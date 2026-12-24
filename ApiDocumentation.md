Authentication Api

1. Register User

POST http://localhost:5000/api/users/register

{
    "name" : "Aklima",
    "email" : "aklimaa773@gmail.com",
    "password": "Aklima773@",
    "profilePhoto": "https://www.magnific.com/free-photo/portrait-white-man-isolated_3199590.htm#fromView=keyword&page=1&position=0&uuid=60daaea7-ae49-44e9-8142-e4e074265d3d&track=ais_hybrid&query=Man+profile"
}

2. Login User

POST http://localhost:5000/api/auth/login

{
    "email" : "aklimaa773@gmail.com",
    "password": "Aklima773@"
}

3.Forget password

POST http://localhost:5000/api/auth/forgot-password

{
    "email" : "aklimaa773@gmail.com"
}


4.Reset password

POST http://localhost:5000/api/auth/reset-password

{
    "email" : "toimurkhan2018@gmail.com",
    "newPassword":"Toimurkhan2018@",
    "otp":"436852"

}


5.RefreshToken

POST http://localhost:5000/api/auth/refresh-token

{
  "refreshToken": "YOUR_REFRESH_TOKEN"
}


6.Google Login

POST http://localhost:5000/api/auth/google

{
  "idToken": "YOUR_GOOGLE_ID_TOKEN"
}


7.EMailVerified
POST http://localhost:5000/api/users/verify-email

{
    "email" : "aklimaa773@gmail.com",
    "password": "Aklima773@",
    "otp":"754593"

}



User profile......

8. My profile

GET http://localhost:5000/api/users/me


9.Update Mt profile

PUT http://localhost:5000/api/users/my-profile

{
    "name" : "karim",
    "email": "kkarim@gmail.com"
    
}


10.UPdate User Status By Admin/SuperAdmin

PATCH http://localhost:5000/api/users/0fc66156-4c5d-436d-9078-7f7800921b6e/role-status

{
    "role" :"CONTENT_WRITER"
}

11.Upload Profile Image

PATCH http://localhost:5000/api/users/profile-image

profileImage : file


12.Get all Users by Admin/SuperAdmin

GET http://localhost:5000/api/users/allusers


Period Tracking 

13.create period tracking Profile

POST http://localhost:5000/api/period-tracker/setup

{
  "startDate": "2026-12-01",
  "endDate": "2026-12-05",
  "ageAtSetup": 25,
  "averageCycleLength": 28,
  "averagePeriodLength": 5,
  "reminderEnabled": true,
  "emailReminderEnabled": true
} 

14. Get My Track

GET http://localhost:5000/api/period-tracker/me

15. Track Cycle

POST http://localhost:5000/api/period-tracker/cycles

{
  "startDate": "2026-11-01",
  "endDate": "2026-11-04",
  "isUnusual": false,
  "notes": "Regular period"
}

16. Get my Calender of tracking Cycle

GET http://localhost:5000/api/period-tracker/calendar

17. Get My Hitory

GET http://localhost:5000/api/period-tracker/history

18. Update my cycle

PATCH http://localhost:5000/api/period-tracker/:cycleId

{
  "startDate": "2026-12-01",
  "endDate": "2026-12-05",
  "ageAtSetup": 25,
  "averageCycleLength": 28,
  "averagePeriodLength": 5,
  "reminderEnabled": true,
  "emailReminderEnabled": true
} 

19.Crating Daily Log

POST http://localhost:5000/api/period-tracker/daily-log

{
  "logDate": "2026-10-07",
  "bleeding": "LIGHT",
  "bleedingColor": "PINK",
  "moods": [
    "HAPPY",
    "CALM"
  ],
  "symptoms": [
    "HEADACHE",
    "FATIGUE",
    "BLOATING"
  ],
  "energyLevel": "LOW",
  "sleepQuality": "GOOD",
  "notes": "Feeling a little tired today"
}

20. Getting Daily Log Data by User

GET http://localhost:5000/api/period-tracker/daily-log

21. Get Insights Data of Cycles

GET http://localhost:5000/api/period-tracker/insights

22.Get Cycle Intelligence data

GET http://localhost:5000/api/period-tracker/intelligence

23. Get REminders FOr Tracking Cycle
GET http://localhost:5000/api/period-tracker/reminders

24.Tracking Reminder Settings

PATCH http://localhost:5000/api/period-tracker/settings

{
  "reminderEnabled": true,
  "emailReminderEnabled": true
}

25. Mark as Read REminder

PATCH http://localhost:5000/api/period-tracker/reminders/:remindersId/read

26. Period Tracking Data convert as report and send it to email and download link getting  POST http://localhost:5000/api/period-tracker/reports/generate



General Advice Seesions Vedio Available applying Copun

27.Create Sessions by specialist

POST http://localhost:5000/api/session/create-session

data: {  "title": "PCOS ",  "description": "A comprehensive learning session covering PCOS",  "category": "PCOS",  "importantPoints": [    "Understanding pregnancy stages",    "Healthy nutrition during pregnancy",    "Importance of regular checkups",    "Maternal physical and mental wellness",    "Understanding baby development"  ],  "autoCreateCoupon": true,  "customCouponCode": "SMART MAMMA",    "couponMaxRedemptions": 100,  "couponExpiresAt": "2027-12-31T23:59:59.000Z"}

video
thumbnail

28. Get sessions according specialist Id 

GET http://localhost:5000/api/session/general-session/specialist/e6acb6d8-51a4-420e-be2a-1f8a1e10bc81

29.Get general session by slug
GET http://localhost:5000/api/session/general-session?slug=pcos

30.Update session status by specialist, admin, superAdmin

PATCH http://localhost:5000/api/session/c929d193-aaba-4653-b431-e32921b0e59f
{
    "status": "PUBLISHED"
}

31. General Session Get Publicly

GET http://localhost:5000/api/session/general-session

32. My Enrollment on Session

GET http://localhost:5000/api/session/my/enrollments

33. Get Session by Specialist Id

GET http://localhost:5000/api/session/general-session/specialist/:specialistId

34. Delete session by spcialist

DELTE http://localhost:5000/api/session/general-session/specialist/:specialistId

35. ENroll user and apply copun 

POST http://localhost:5000/api/session/apply-coupon/:sessionId

36. Create comment on any general session after enrolment

POST http://localhost:5000/api/comments/:sessionId

{
    "sessionId":"fdd7c3ac-8c89-45c0-93d7-0d8d80f05266",
    "content":"this is my 1st comment"
}

37. Create reply on comment

POST http://localhost:5000/api/comments/:commentId

{
    "commentId":"fdd7c3ac-8c89-45c0-93d7-0d8d80f05266",
    "content":"this is my 1st reply"
}

38. Get my comment

GET http://localhost:5000/api/comments/:sessionId


Specialist Paid Schedule

39. Create Schedule by specialist Doctor

POST http://localhost:5000/api/schedule/create-schedule

{
  "startDateTime": "2026-12-18T09:00:00.000Z",
  "endDateTime": "2026-12-18T11:00:00.000Z",
  "meetingLink": "https://meet.google.com/abc-defg-hij"
}

40. get all schedule by user 

GET http://localhost:5000/api/schedule/all-schedules

41. Get Specialist schedule  by specialist 

GET http://localhost:5000/api/schedule/my-schedules

42. Get Todays Avialable schedule

GET http://localhost:5000/api/schedule/todays-schedule?specialistId=e6acb6d8-51a4-420e-be2a-1f8a1e10bc81

43. update schedule by specialist

PATCH http://localhost:5000/api/schedule/update-schedule/0f858509-4161-4491-8776-6746a43e19c1

{
    "startDateTime": "2026-12-19T13:00:00.000Z",
    "endDateTime": "2026-12-19T16:00:00.000Z",
    "meetingLink": "https://meet.google.com/abc-defg-hij"
}

44. Published schedule by id

PATCH http://localhost:5000/api/schedule/publish-schedule/266a6d28-f65d-40a6-bb5f-55c172f9ec92

{
    "startDateTime":"2026-12-19T09:00:00.000Z",
    "endDateTime": "2026-12-19T14:00:00.000Z",
    "meetingLink": "https://meet.google.com/abc-defg-hij"
}

43. Get Schedule by schedule id

GET http://localhost:5000/api/schedule/266a6d28-f65d-40a6-bb5f-55c172f9ec92

44. Delete Schedule ID

DELETE http://localhost:5000/api/schedule/266a6d28-f65d-40a6-bb5f-55c172f9ec92

Book Appointment

45. Book Appointment

POST http://localhost:5000/api/v1/appointment/book-appointment

{
  "scheduleId": "0f858509-4161-4491-8776-6746a43e19c1",
  "specialistId": "e6acb6d8-51a4-420e-be2a-1f8a1e10bc81"
}

46. pay appointment by bikash

POST http://localhost:5000/api/v1/appointment/pay-appointment

{
    "appointmentId": "c4965443-d3fa-431c-8c77-44978d1bdaf6"
}

47. Cancel Apoointment

POST http://localhost:5000/api/v1/appointment/cancel-appointment

{
    "appointmentId":"744b975c-b169-4f94-8c46-b8bd322f7cf5"
}

48. Get my appointment by ID

GET http://localhost:5000/api/v1/appointment/bc71967e-9534-4483-9161-0723cd93540e

48. Get all appointment by Admin/SuperAdmin

GET http://localhost:5000/api/v1/appointment/all-appointment

49. Get appointment by specialist

GET http://localhost:5000/api/v1/appointment/specialist-appointments

50. Get user (my) appointment

GET http://localhost:5000/api/v1/appointment/my-appointments

51. Update appointment status by specialist

PATCH http://localhost:5000/api/v1/appointment/update-status/c4965443-d3fa-431c-8c77-44978d1bdaf6

{"status":"ONGOING"}

Payment by bikas

52. Get my Payments

GET http://localhost:5000/api/payments/my-payments

53. All my Payments

GET http://localhost:5000/api/payments/all-payments

54. Get Payments by id

GET http://localhost:5000/api/payments/c70f15ce-f0eb-44e9-bc3f-0624a28375ee




Prescription Generate and get on email

55. create prescriptrion

POST http://localhost:5000/api/prescription/create-prescription
{
  "appointmentId": "bc71967e-9534-4483-9161-0723cd93540e",
  "findings": "Patient reports irregular menstrual cycles and fatigue. Lifestyle assessment completed.",
  "medicines": [
    {
      "name": "Medicine Name 1",
      "dosage": "1 tablet twice daily",
      "duration": "7 days",
      "instructions": "Take after meals"
    },
    {
      "name": "Medicine Name 2",
      "dosage": "1 tablet once daily",
      "duration": "30 days",
      "instructions": "Take in the morning"
    },
    {
      "name": "Medicine Name 3",
      "dosage": "As prescribed",
      "duration": "5 days",
      "instructions": ""
    }
  ]
}

56. Get Prescription

GET http://localhost:5000/api/prescription/bc71967e-9534-4483-9161-0723cd93540e

