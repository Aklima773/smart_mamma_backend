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