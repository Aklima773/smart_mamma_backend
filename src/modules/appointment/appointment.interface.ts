export interface IBookAppointmentPayload {
	scheduleId: string;
    specialistId: string
}
export interface IPayAppointmentPayload {
	appointmentId: string;
}
export interface ICancelAppointmentPayload {
	appointmentId: string;
}

export interface IUpdateAppointmentStatusPayload {
	status: "ONGOING" | "COMPLETED";
	// status: AppointmentStatus
}
