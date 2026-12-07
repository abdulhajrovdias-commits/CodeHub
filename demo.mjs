import { PrismaClient } from "@prisma/client";
import { randomBytes } from "node:crypto";
import { hashPassword } from "../lib/password.mjs";
const db=new PrismaClient();
const identities=[
 ["admin@codehub.test","Администратор","ADMIN"],
 ["teacher@codehub.test","Преподаватель","TEACHER"],
 ["student@codehub.test","Студент","STUDENT"]
];
try{
 const accounts=await db.$transaction(async tx=>{
  await tx.$executeRaw`LOCK TABLE "User" IN SHARE ROW EXCLUSIVE MODE`;
  if(await tx.user.count()!==0)throw Error("Demo setup requires a fresh database. Existing accounts are preserved.");
  const results=[];
  for(const [email,name,role] of identities){
   const password=randomBytes(12).toString("base64url");
   const user=await tx.user.create({data:{email,name,role,passwordHash:await hashPassword(password)}});
   results.push({user,password});
  }
  const [,teacher,student]=results;
  const course=await tx.course.create({data:{title:"Демонстрация CodeHub",ownerId:teacher.user.id,published:true,seedKey:"demo-v1"}});
  await tx.enrollment.create({data:{courseId:course.id,userId:student.user.id}});
  await tx.lesson.create({data:{courseId:course.id,title:"Практика: удвоение числа",theory:"Прочитайте целое число из input() и выведите удвоенное значение.",example:"print(int(input()) * 2)",coding:{create:{cases:[{input:"2",expected:"4"},{input:"-7",expected:"-14"},{input:"0",expected:"0"}]}}}});
  await tx.lesson.create({data:{courseId:course.id,title:"Итоговый тест Python",theory:"Выберите правильные варианты.",example:"",exam:{create:{final:true,rules:["clipboard","tabs","devtools","context","fullscreen","ip","browser","parallel"]}},questions:{create:[{prompt:"Что выведет print(3 * 4)?",options:["7","12","34"],expected:"12"},{prompt:"Какая функция читает строку?",options:["print","len","input"],expected:"input"}]}}});
  return results;
 });
 for(const {user,password} of accounts)console.log(user.role,user.email,password);
 console.log("Demo accounts created. Save credentials privately.");
}finally{await db.$disconnect()}
