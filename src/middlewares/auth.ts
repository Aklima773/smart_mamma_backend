import { NextFunction, Request, Response } from "express";

import { catchAsync } from "../utils/catchAsync.js";
import { jwtUtils } from "../utils/jwt.js";
import config from "../config/index.js";
import { JwtPayload } from "jsonwebtoken";
import { prisma } from "../lib/prisma.js";
import { Role } from "../../prisma/src/generated/prisma/enums.js";


export interface RequestUser{
                email:string;
                name: string;
                id: string;
                role:Role;
}
declare global{

    namespace Express{
        interface Request{
            user?:RequestUser
        }
    }
}

export const auth = (...requiredRoles : Role[]) =>{
    return catchAsync(async (req: Request, res:Response, next: NextFunction)=>{

        const token = req.cookies.accessToken ? 
        req.cookies.accessToken
        : req.headers.authorization?.startsWith("Bearer")? 
        req.headers.authorization?.split("")[1]
         : req.headers.authorization;

        if(!token){
            throw new Error("You are not logged in.please log in to access this resource");

        }

         const verifiedToken = jwtUtils.verifyToken(token, config.jwt_access_secret)
    
        // console.log(verifiedToken)
    
      if(!verifiedToken.success){
        throw new Error(verifiedToken.error)
      }

       const {email,name,id,role}= verifiedToken.data as JwtPayload;

         if(requiredRoles.length && !requiredRoles.includes(role)){
        throw new Error( "Forbidden. You dont have permission to access this resource")

         
        }
     

        const user =await prisma.user.findUnique({
            where:{
                id,email,name,role
            }
        });

        if(!user){
            throw new Error("User not found. please log in again")
        }

        if(user.activeStatus === "SUSPENDED"){
            throw new Error("Your account has been SUSPENDED. Please contact support ")
        }

        req.user={
            email,
            name,
            id,
            role
        }
        next();
    }
    )
}