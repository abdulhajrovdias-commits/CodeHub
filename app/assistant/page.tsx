import Link from "next/link";
import {db} from "../../lib/db";
import {viewer} from "../../lib/session";
import {askTutor} from "./actions";
export default async function Assistant({searchParams}:{searchParams:Promise<{error?:string}>}){
 const user=await viewer(), {error}=await searchParams;
 const messages=await db.tutorMessage.findMany({where:{userId:user.id},orderBy:{id:"desc"},take:20});
 const ai=Boolean(process.env.OPENAI_API_KEY);
 return <><Link href="/">← Кабинет</Link><div className="page-heading"><div><small>CODEHUB / НАСТАВНИК</small><h1>Помощник Python</h1><p>Разбирайте код, ошибки и непонятные темы в собственном темпе.</p></div><span className="pill">{ai?"ИИ настроен":"Учебный справочник"}</span></div>
 <section className="assistant-panel"><h2>{ai?"Диалог с ИИ":"Справочник Python"}</h2><p className="muted">{ai?"Ответы генерирует модель OpenAI. Вопросы и история сохраняются в вашем кабинете.":"Локальные подсказки доступны сейчас. Для свободного диалога настройте OPENAI_API_KEY на сервере."}</p>
 <div className="chat-history">{!messages.length&&<div className="chat-bot"><strong>Наставник</strong><p>С чего начнём? Например, как работает цикл for или почему Python выдаёт ошибку.</p></div>}{messages.reverse().map(m=><div key={m.id}><div className="chat-user"><strong>Вы</strong><p>{m.question}</p></div><div className="chat-bot"><small>{m.source==="ai"?"ИИ-помощник":"Справочник"}</small><p className="prose">{m.answer}</p></div></div>)}</div>
 {error&&<p role="alert">{error==="limit"?"Подождите минуту перед следующим вопросом.":error==="api"?"Модель недоступна. Проверьте ключ и лимит API.":"Введите вопрос до 2000 символов."}</p>}
 <form action={askTutor} id="latest"><label>Ваш вопрос<textarea name="question" required maxLength={2000} rows={3} placeholder="Объясни, как работает range(5)"/></label><button>Отправить вопрос →</button></form></section></>;
}
