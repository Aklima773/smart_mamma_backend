
import PDFDocument from "pdfkit";
import { IPeriodPDFData } from "./periodReport.interface.js";



const formatDate = (date: Date): string => {
  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
};

const displayValue = (
  value: string | null | undefined
): string => {
  return value?.trim() || "Not recorded";
};

const getFrequency = (values: string[]) => {
  const frequency: Record<string, number> = {};

  for (const value of values) {
    const cleaned = value.trim();

    if (!cleaned) continue;

    frequency[cleaned] = (frequency[cleaned] || 0) + 1;
  }

  return Object.entries(frequency)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);
};

const calculatePeriodDuration = (
  startDate: Date,
  endDate: Date
): number => {
  const start = Date.UTC(
    startDate.getUTCFullYear(),
    startDate.getUTCMonth(),
    startDate.getUTCDate()
  );

  const end = Date.UTC(
    endDate.getUTCFullYear(),
    endDate.getUTCMonth(),
    endDate.getUTCDate()
  );

  return Math.round((end - start) / 86400000) + 1;
};

const addSectionTitle = (
  doc: PDFKit.PDFDocument,
  title: string
) => {
  if (doc.y > 700) {
    doc.addPage();
  }

  doc.moveDown(0.7);

  doc
    .font("Helvetica-Bold")
    .fontSize(14)
    .fillColor("#C83E75")
    .text(title);

  doc.moveDown(0.4);

  doc
    .font("Helvetica")
    .fontSize(10)
    .fillColor("#333333");
};

const addLabelValue = (
  doc: PDFKit.PDFDocument,
  label: string,
  value: string
) => {
  if (doc.y > 735) {
    doc.addPage();
  }

  doc.font("Helvetica-Bold").text(`${label}: `, {
    continued: true,
  });

  doc.font("Helvetica").text(value);
};

export const generatePeriodPDF = async (
  data: IPeriodPDFData
): Promise<Buffer> => {
  const pdfDocument = new PDFDocument({
    size: "A4",
    margins: {
      top: 45,
      bottom: 55,
      left: 50,
      right: 50,
    },
    bufferPages: true,
    info: {
      Title: "SmartMamma Period Tracking Report",
      Author: "SmartMamma",
      Subject: "Menstrual tracking history",
    },
  });

  const pdfChunks: Buffer[] = [];

  pdfDocument.on("data", (chunk: Buffer) => {
    pdfChunks.push(chunk);
  });

  const pdfReadyPromise = new Promise<Buffer>(
    (resolve, reject) => {
      pdfDocument.on("end", () => {
        resolve(Buffer.concat(pdfChunks));
      });

      pdfDocument.on("error", reject);
    }
  );

  // ==================================
  // 1. REPORT HEADER
  // ==================================

  pdfDocument
    .font("Helvetica-Bold")
    .fontSize(26)
    .fillColor("#C83E75")
    .text("SmartMamma", {
      align: "center",
    });

  pdfDocument
    .font("Helvetica")
    .fontSize(15)
    .fillColor("#333333")
    .text("Menstrual Health Tracking Report", {
      align: "center",
    });

  pdfDocument.moveDown(1.5);

  addSectionTitle(pdfDocument, "Report Information");

  addLabelValue(pdfDocument, "Name", data.userName);
  addLabelValue(pdfDocument, "Email", data.email);

  addLabelValue(
    pdfDocument,
    "Report Start",
    formatDate(data.startDate)
  );

  addLabelValue(
    pdfDocument,
    "Report End",
    formatDate(data.endDate)
  );

  addLabelValue(
    pdfDocument,
    "Generated On",
    formatDate(new Date())
  );

  // ==================================
  // 2. TRACKING OVERVIEW
  // ==================================

  addSectionTitle(pdfDocument, "Tracking Overview");

  const completedCycles = data.cycles.filter(
    (cycle) => cycle.endDate !== null
  );

  const durations = completedCycles.map((cycle) =>
    calculatePeriodDuration(
      cycle.startDate,
      cycle.endDate!
    )
  );

  const recordedCycleLengths: number[] = [];

  const sortedCycles = [...data.cycles].sort(
    (a, b) =>
      a.startDate.getTime() - b.startDate.getTime()
  );

  for (let i = 1; i < sortedCycles.length; i++) {
    const previous = sortedCycles[i - 1];
    const current = sortedCycles[i];

    if (!previous || !current) continue;

    const length = Math.round(
      (Date.UTC(
        current.startDate.getUTCFullYear(),
        current.startDate.getUTCMonth(),
        current.startDate.getUTCDate()
      ) -
        Date.UTC(
          previous.startDate.getUTCFullYear(),
          previous.startDate.getUTCMonth(),
          previous.startDate.getUTCDate()
        )) /
        86400000
    );

    if (length > 0) {
      recordedCycleLengths.push(length);
    }
  }

  const averageOf = (values: number[]): number | null => {
    if (!values.length) return null;

    return Math.round(
      values.reduce((sum, value) => sum + value, 0) /
        values.length
    );
  };

  addLabelValue(
    pdfDocument,
    "Total recorded cycles",
    String(data.cycles.length)
  );

  addLabelValue(
    pdfDocument,
    "Completed periods",
    String(completedCycles.length)
  );

  addLabelValue(
    pdfDocument,
    "Average cycle length",
    `${averageOf(recordedCycleLengths) ??
      data.tracker.averageCycleLength ??
      "Not available"} days`
  );

  addLabelValue(
    pdfDocument,
    "Average period duration",
    `${averageOf(durations) ??
      data.tracker.averagePeriodLength ??
      "Not available"} days`
  );

  addLabelValue(
    pdfDocument,
    "Shortest recorded cycle",
    recordedCycleLengths.length
      ? `${Math.min(...recordedCycleLengths)} days`
      : "Not available"
  );

  addLabelValue(
    pdfDocument,
    "Longest recorded cycle",
    recordedCycleLengths.length
      ? `${Math.max(...recordedCycleLengths)} days`
      : "Not available"
  );

  addLabelValue(
    pdfDocument,
    "Unusual cycles recorded",
    String(
      data.cycles.filter((cycle) => cycle.isUnusual).length
    )
  );

  // ==================================
  // 3. SYMPTOM SUMMARY
  // ==================================

  const allSymptoms = data.dailyLogs.flatMap(
    (log) => log.symptoms || []
  );

  const symptomFrequency = getFrequency(allSymptoms);

  addSectionTitle(pdfDocument, "Symptom Summary");

  if (!symptomFrequency.length) {
    pdfDocument.text("No symptoms recorded.");
  } else {
    for (const item of symptomFrequency) {
      addLabelValue(
        pdfDocument,
        item.name,
        `${item.count} recorded entries`
      );
    }
  }

  // ==================================
  // 4. MOOD SUMMARY
  // ==================================

  const allMoods = data.dailyLogs.flatMap(
    (log) => log.moods || []
  );

  const moodFrequency = getFrequency(allMoods);

  addSectionTitle(pdfDocument, "Mood Summary");

  if (!moodFrequency.length) {
    pdfDocument.text("No moods recorded.");
  } else {
    for (const item of moodFrequency) {
      addLabelValue(
        pdfDocument,
        item.name,
        `${item.count} recorded entries`
      );
    }
  }

  // ==================================
  // 5. BLEEDING FLOW SUMMARY
  // ==================================

  const bleedingFrequency = getFrequency(
    data.dailyLogs
      .map((log) => log.bleeding)
      .filter((value): value is string =>
        Boolean(value && value !== "NONE")
      )
  );

  addSectionTitle(pdfDocument, "Bleeding Flow Summary");

  if (!bleedingFrequency.length) {
    pdfDocument.text("No bleeding flow recorded.");
  } else {
    for (const item of bleedingFrequency) {
      addLabelValue(
        pdfDocument,
        item.name,
        `${item.count} recorded entries`
      );
    }
  }

  // ==================================
  // 6. PERIOD HISTORY
  // ==================================

  addSectionTitle(pdfDocument, "Period Cycle History");

  if (!data.cycles.length) {
    pdfDocument.text("No period cycles recorded.");
  }

  for (let i = 0; i < sortedCycles.length; i++) {
    const cycle = sortedCycles[i];

    if (!cycle) continue;

    if (pdfDocument.y > 690) {
      pdfDocument.addPage();
    }

    pdfDocument
      .font("Helvetica-Bold")
      .fontSize(11)
      .fillColor("#C83E75")
      .text(`Period ${i + 1}`);

    pdfDocument.font("Helvetica").fontSize(10).fillColor("#333333");

    addLabelValue(
      pdfDocument,
      "Start date",
      formatDate(cycle.startDate)
    );

    addLabelValue(
      pdfDocument,
      "End date",
      cycle.endDate
        ? formatDate(cycle.endDate)
        : "Ongoing / not recorded"
    );

    addLabelValue(
      pdfDocument,
      "Duration",
      cycle.endDate
        ? `${calculatePeriodDuration(
            cycle.startDate,
            cycle.endDate
          )} days`
        : "Incomplete record"
    );

    addLabelValue(
      pdfDocument,
      "Unusual cycle",
      cycle.isUnusual ? "Yes" : "No"
    );

    addLabelValue(
      pdfDocument,
      "Notes",
      displayValue(cycle.notes)
    );

    pdfDocument.moveDown(0.6);
  }

  // ==================================
  // 7. DAILY TRACKING HISTORY
  // ==================================

  pdfDocument.addPage();

  addSectionTitle(pdfDocument, "Daily Tracking History");

  if (!data.dailyLogs.length) {
    pdfDocument.text("No daily tracking records found.");
  }

  for (let i = 0; i < data.dailyLogs.length; i++) {
    const log = data.dailyLogs[i];

    if (!log) continue;

    if (pdfDocument.y > 665) {
      pdfDocument.addPage();
    }

    pdfDocument
      .font("Helvetica-Bold")
      .fontSize(11)
      .fillColor("#C83E75")
      .text(formatDate(log.logDate));

    pdfDocument.font("Helvetica").fontSize(10).fillColor("#333333");

    addLabelValue(
      pdfDocument,
      "Bleeding flow",
      displayValue(log.bleeding)
    );

    addLabelValue(
      pdfDocument,
      "Bleeding color",
      displayValue(log.bleedingColor)
    );

    addLabelValue(
      pdfDocument,
      "Symptoms",
      log.symptoms.length
        ? log.symptoms.join(", ")
        : "Not recorded"
    );

    addLabelValue(
      pdfDocument,
      "Moods",
      log.moods.length
        ? log.moods.join(", ")
        : "Not recorded"
    );

    addLabelValue(
      pdfDocument,
      "Energy level",
      displayValue(log.energyLevel)
    );

    addLabelValue(
      pdfDocument,
      "Sleep quality",
      displayValue(log.sleepQuality)
    );

    addLabelValue(
      pdfDocument,
      "Notes",
      displayValue(log.notes)
    );

    pdfDocument.moveDown(0.8);
  }

  // ==================================
  // 8. DISCLAIMER
  // ==================================

  if (pdfDocument.y > 700) {
    pdfDocument.addPage();
  }

  pdfDocument.moveDown();

  pdfDocument
    .fontSize(9)
    .fillColor("#777777")
    .text(
      "Health Information Disclaimer: This document summarizes information entered by the user. Cycle statistics are calculated from recorded dates. This report does not provide a medical diagnosis or confirm ovulation, fertility, or any medical condition. Please consult a qualified healthcare professional for medical concerns.",
      {
        align: "justify",
        lineGap: 3,
      }
    );

  // ==================================
  // 9. PAGE NUMBERS
  // ==================================

  const pageRange = pdfDocument.bufferedPageRange();

  for (let i = 0; i < pageRange.count; i++) {
    pdfDocument.switchToPage(i);

    pdfDocument
      .fontSize(8)
      .fillColor("#888888")
      .text(
        `SmartMamma | Page ${i + 1} of ${pageRange.count}`,
        50,
        800,
        {
          width: 495,
          align: "center",
        }
      );
  }

  pdfDocument.end();

  return pdfReadyPromise;
};
