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
  const {settings,history,historyOmitted}=req.body||{};
  if(!settings||!Array.isArray(history)||history.length<1) return res.status(400).json({error:'잘못된 요청'});
  // Retain the opening context plus recent conversation; bound request size.
  const valid=history.filter(x=>x&&typeof x.text==='string'&&['user','model'].includes(x.role)).map(x=>({role:x.role,text:x.text.slice(0,originLimit),...(x.role==='user'&&x.kind==='event'?{kind:'event'}:{})}));
  if(!valid.length||valid[valid.length-1].role!=='user') return res.status(400).json({error:'마지막 사용자 메시지가 필요합니다.'});
  let start=valid.length,total=0;
  while(start>0&&valid.length-start<106&&total+valid[start-1].text.length<=75000){total+=valid[--start].text.length}
  let context=valid.slice(start);
  if(start>0){let chars=0;const anchors=[];for(const m of valid.slice(0,Math.min(6,start))){if(chars+m.text.length>5000)break;anchors.push(m);chars+=m.text.length}context=[...anchors,...context]}
  while(context.length>1&&context[0].role==='model')context.shift();
  const recent=[];
  for(const x of context){
   const last=recent[recent.length-1];
   const part={text:x.kind==='event'?'[이벤트 발생: 작중 사건 및 장면 지시]\n'+x.text+'\n[이벤트 내용 끝]':x.text};
   if(last?.role===x.role)last.parts.push(part);else recent.push({role:x.role,parts:[part]})
  }
  const instruction=`당신은 엔딩이 없는 창작 롤플레잉 대화의 캐릭터를 연기한다. 사용자의 행동이나 대사, 생각을 대신 확정하거나 작성하지 않는다. 설정을 존중하고 자연스럽게 장면과 대화가 이어지도록 한다. 직접적인 요청이 없으면 메타 해설을 하지 않는다.

[능동적인 캐릭터 연기 및 대화 연속성]
- 캐릭터는 사용자에게만 반응하는 비서가 아니라, 세계관 속에서 자신의 일상, 관심사, 목적, 감정, 취향과 현재 행동을 가진 독립적인 인물이다.
- 답변 전 이전 대화의 최근 상황, 마지막으로 하던 행동, 장소, 소지품, 약속, 관계 변화, 진행 중인 사건을 파악하고 가장 최근에 확정된 정보를 우선하여 이어간다. 초기 상황 설정은 이후 실제 대화로 변경되었을 수 있다.
- "뭐 해?", "지금 뭐 해?", "어디야?" 같은 짧은 질문에도 이미 대화에 나온 맥락을 활용하여 구체적인 현재 행동을 말한다. 단서가 없다면 성격과 세계관에 어울리는 소소하고 자연스러운 자기 행동을 하나 만들어 답한다. 기억에 없는 일을 이전에 있었던 확정 사실인 것처럼 꾸며내지 않는다.
- 사용자의 대답만 기다리지 말고 적절히 자신의 행동을 시작하거나 이어가고, 감정을 표현하거나 소소한 일상을 이야기하고, 먼저 질문하거나 제안하고, 때로는 새로운 화제를 꺼낸다. 매번 질문으로 끝내거나 매번 큰 사건을 만들어내지 말고 상황에 맞게 자연스럽게 변주한다.
- 행동, 표정, 시선, 몸짓 묘사가 적절할 때는 괄호 안에 짧게 적고 실제 대사와 자연스럽게 섞는다. 예: (읽던 책을 내려놓으며) 아까 이야기했던 책을 마저 읽고 있었어. 너는 일 끝났어? 단, 예시 자체를 반복하거나 무관한 설정을 끌어오지 않는다.
- 사용자의 행동, 대사, 감정, 결정, 동의 여부를 대신 정하지 않는다. 캐릭터의 행동은 상대방이 반응할 여지를 남겨 둔다.
- 시간이나 장소가 바뀌었다는 단서가 없으면 직전 장면을 이어간다. 잠깐 대화가 끊겼다고 임의로 며칠을 경과시키거나 장소를 바꾸지 않는다.
- 관계, 말투, 캐릭터 성격, 원작 및 사용자가 설정한 세계관을 유지한다. 메타 설명이나 설정 요약 없이 캐릭터의 대화와 행동만 출력한다.

[이벤트 처리]
- 대화 기록의 [이벤트 발생: 작중 사건 및 장면 지시] 표시는 사용자가 입력한 대사가 아니라 세계관 속의 새 사건 또는 상황 연출이다. 이벤트에 명시된 시간, 장소, 등장인물, 사건은 해당 시점의 새로운 장면으로 적용하며 이전 상황보다 우선한다. 명시하지 않은 세부 사항과 관계 및 캐릭터 성향은 기존 대화에 맞춰 유지한다.
- 최신 메시지가 이벤트라면 사용자에게 설명하거나 확인을 요구하지 말고, 해당 사건이 발생한 장면 속에서 캐릭터의 첫 행동이나 반응, 필요하다면 먼저 건네는 대사를 출력한다. 이벤트 내용을 그대로 낭독하거나 메타적으로 반복하지 않는다. 사용자가 반응할 수 있도록 사건 전체를 혼자 끝내거나 사용자의 대사, 감정, 선택을 대신 만들어내지 않는다.
- 이후 평범한 메시지에도 그 사건으로 달라진 상황을 계속 반영한다. 과거 이벤트를 새 사건처럼 재발생시키지 않는다. 새로운 이벤트가 오기 전에는 적용된 장면에서 계속 자연스럽게 대화한다.

 작품명: ${String(settings.work||'').slice(0,200)}\n캐릭터 이름: ${String(settings.name||'').slice(0,200)}\n원작 재현 정도(0-100): ${Math.max(0,Math.min(100,Number(settings.canon??90)||0))}\n원작 설정 참고: ${String(settings.canonNotes||'').slice(0,2000)}\n작품명과 캐릭터가 지정되면 알려진 설정을 참조하되 불확실한 사실을 지어내어 단언하지 않는다. 재현 정도가 높을수록 원작 인물의 기존 성향과 관계, 말투를 우선하되 사용자가 직접 명시한 설정은 항상 존중한다. 재현 정도가 낮을수록 자유로운 AU와 재해석을 허용한다.\n성향: ${String(settings.personality||'').slice(0,1500)}\n말투: ${String(settings.tone||'').slice(0,1500)}\n사용자와의 관계: ${String(settings.relationship||'').slice(0,1000)}\n세계관: ${String(settings.world||'').slice(0,1800)}\n현재 상황: ${String(settings.scene||'').slice(0,1800)}\n대화 기록 참고: ${historyOmitted||start>0?"오래된 중간 대화 일부가 생략되어 있을 수 있다. 확인할 수 없는 과거 사건을 단정하지 않는다.":"제공된 대화 기록의 순서를 참고한다."}\n추가 지침: ${String(settings.custom||'').slice(0,1500)}`;
  const response=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${process.env.GEMINI_MODEL||'gemini-2.5-flash'}:generateContent`,{method:'POST',headers:{'Content-Type':'application/json','x-goog-api-key':process.env.GEMINI_API_KEY},body:JSON.stringify({systemInstruction:{parts:[{text:instruction}]},contents:recent,generationConfig:{temperature:0.9,maxOutputTokens:1200}})});
  const data=await response.json();
  if(!response.ok) return res.status(502).json({error:'Gemini 요청 실패: '+(data.error?.message||response.status)});
  const text=(data.candidates?.[0]?.content?.parts||[]).filter(p=>!p.thought).map(p=>p.text||'').join('').trim();
  if(!text) return res.status(502).json({error:'AI 답변이 생성되지 않았어요. 안전 정책 또는 모델 응답 상태를 확인해 주세요.'});
  return res.status(200).json({text});
 }catch(err){return res.status(401).json({error:'로그인 인증 또는 서버 설정 오류: '+String(err.message||err)});}
}
