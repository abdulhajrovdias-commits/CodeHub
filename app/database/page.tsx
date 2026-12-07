import Link from "next/link";
import {notFound} from "next/navigation";
import {db} from "../../lib/db";
import {viewer} from "../../lib/session";
export const dynamic="force-dynamic";
export default async function Database(){
 const user=await viewer();
 if(user.role!=="ADMIN")notFound();
 const [users,courses,lessons,attempts,exams,tutoring,events,recent]=await Promise.all([
 db.user.count(),db.course.count(),db.lesson.count(),db.attempt.count(),db.exam.count(),db.tutorMessage.count(),db.examEvent.count(),
 db.attempt.findMany({take:12,orderBy:{id:"desc"},include:{student:{select:{name:true}},lesson:{select:{title:true}}}})
 ]);
 return <><Link href="/">← Кабинет</Link><div className="page-heading"><div><small>CODEHUB / АДМИНИСТРИРОВАНИЕ</small><h1>Данные платформы</h1><p>Сводка записей PostgreSQL в реальном времени.</p></div><span className="pill">● PostgreSQL подключена</span></div>
 <div className="metrics">{[["Пользователи",users],["Курсы",courses],["Уроки и задания",lessons],["Попытки",attempts],["Excel-тесты",exams],["Диалоги с помощником",tutoring],["События честности",events]].map(([label,value])=><div className="metric" key={label}><small>{label}</small><strong>{value}</strong></div>)}</div>
 <section><h2>Последние результаты</h2>{!recent.length&&<p>Попыток пока нет.</p>}<div className="table-scroll"><table><thead><tr><th>Студент</th><th>Урок</th><th>Оценка</th><th>Дата</th></tr></thead><tbody>{recent.map(a=><tr key={a.id}><td>{a.student.name}</td><td>{a.lesson.title}</td><td>{a.score}%</td><td>{a.createdAt.toLocaleString("ru-RU",{timeZone:"Asia/Qyzylorda"})}</td></tr>)}</tbody></table></div></section></>;
}
