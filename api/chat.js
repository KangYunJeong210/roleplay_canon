import admin from 'firebase-admin';
const originLimit = 6000;
if (!admin.apps.length) {
 const creds = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '{}');
 admin.initializeApp({credential: admin.credential.cert(creds), projectId: process.env.FIREBASE_PROJECT_ID});
}
export default async function handler(req,res){
 if(req.method!=='POST') return res.status(405).json({error:'POST only'});
 try{
  const token = (req.headers.authorization||'').replace(/^Bearer /,'');
  const user=await admin.auth().verifyIdToken(token);
  if(process.env.ALLOWED_UID && user.uid!==process.env.ALLOWED_UID) return res.status(403).json({error:'접근 권한이 없습니다.'});
  const {settings,history}=req.body||{};
  if(!settings||!Array.isArray(history)||history.length<1) return res.status(400).json({error:'잘못된 요청'});
  const recent=history.slice(-26).map(x=>({role:x.role==='model'?'model':'user',parts:[{text:String(x.text||'').slice(0,originLimit)}]}));
  const instruction=`당신은 엔딩이 없는 창작 롤플레잉 대화의 캐릭터를 연기한다. 사용자의 행동이나 대사, 생각을 대신 확정하거나 작성하지 않는다. 설정을 존중하고 자연스럽게 장면과 대화가 이어지도록 한다. 직접적인 요청이 없으면 메타 해설을 하지 않는다. 작품명: ${String(settings.work||'').slice(0,200)}\n캐릭터 이름: ${String(settings.name||'').slice(0,200)}\n원작 재현 정도(0-100): ${Math.max(0,Math.min(100,Number(settings.canon??90)||0))}\n원작 설정 참고: ${String(settings.canonNotes||'').slice(0,2000)}\n작품명과 캐릭터가 지정되면 알려진 설정을 참조하되 불확실한 사실을 지어내어 단언하지 않는다. 재현 정도가 높을수록 원작 인물의 기존 성향과 관계, 말투를 우선하되 사용자가 직접 명시한 설정은 항상 존중한다. 재현 정도가 낮을수록 자유로운 AU와 재해석을 허용한다.\n성향: ${String(settings.personality||'').slice(0,1500)}\n말투: ${String(settings.tone||'').slice(0,1500)}\n사용자와의 관계: ${String(settings.relationship||'').slice(0,1000)}\n세계관: ${String(settings.world||'').slice(0,1800)}\n현재 상황: ${String(settings.scene||'').slice(0,1800)}\n추가 지침: ${String(settings.custom||'').slice(0,1500)}`;
  const response=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${process.env.GEMINI_MODEL||'gemini-2.5-flash'}:generateContent`,{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':process.env.GEMINI_API_KEY},body:JSON.stringify({systemInstruction:{parts:[{text:instruction}]},contents:recent,generationConfig:{temperature:0.9,maxOutputTokens:1200}})});
  const data=await response.json();
  if(!response.ok) return res.status(502).json({error:'Gemini 요청 실패: '+(data.error?.message||response.status)});
  const text=(data.candidates?.[0]?.content?.parts||[]).map(p=>p.text||'').join('').trim();
  if(!text) return res.status(502).json({error:'AI 답변이 생성되지 않았어요. 안전 정책 또는 모델 응답 상태를 확인해 주세요.'});
  return res.status(200).json({text});
 }catch(err){return res.status(401).json({error:'로그인 인증 또는 서버 설정 오류: '+String(err.message||err)});}
}
