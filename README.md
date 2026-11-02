# itsmine roleplay (GitHub + Vercel + Firebase + Gemini)

이 프로젝트는 기존 주문 관리 앱과 분리된 독립 웹앱입니다.

1. Firebase에서 **새 프로젝트** 생성. Authentication > Google 켜기. Firestore 생성 후 `firestore.rules`의 내용을 **규칙** 탭에 게시. 특정 사용자 한 명만 사용하려면 `request.auth.uid == userId`에 더해 `request.auth.uid == "본인_UID"`도 추가하세요.
2. Firebase 프로젝트 설정 > 내 앱 > 웹앱에서 발급한 `firebaseConfig`를 `firebase-config.js`에 입력. 기존 주문 관리 프로젝트 구성값은 사용하지 않는 것을 권장합니다.
3. Firebase 프로젝트 설정 > 서비스 계정 > 새 비공개 키 생성. JSON 내용을 **공개 GitHub에 올리지 마세요**.
4. Google AI Studio에서 Gemini API 키 생성. **이 키도 공개 GitHub에 올리지 마세요**.
5. GitHub 새 저장소에 여기 있는 파일들 업로드. Vercel 새 프로젝트로 해당 저장소 배포 (Node.js 서버리스 `/api/chat` 포함; npm install 자동 실행).
6. Vercel 프로젝트 Settings > Environment Variables에 아래 값 등록하고 재배포:
   - `GEMINI_API_KEY` = Gemini API 키
   - `FIREBASE_PROJECT_ID` = Firebase 프로젝트 ID
   - `FIREBASE_SERVICE_ACCOUNT_JSON` = Firebase 서비스 계정 JSON 전체 한 줄
   - `ALLOWED_UID` = 본인 Firebase Authentication 사용자 UID (선택, 다른 로그인 사용자 차단 권장)
   - `GEMINI_MODEL` = `gemini-2.5-flash` (선택)
7. Firebase Authentication > Settings > Authorized domains 에 Vercel 도메인 등록.
8. 최초 로그인 후 폴더 및 대화방 생성. 캐릭터 설정(성향/말투/관계/상황)을 언제든 바꿀 수 있으며 다음 답변부터 반영됩니다.

주의: Gemini의 서비스 정책과 안전 제한은 적용되며 우회되지 않습니다. Gemini API 사용량에 따라 비용이 발생할 수 있습니다. Firebase 프로젝트 보안 규칙을 주문관리용 기존 프로젝트에 덮어쓰지 마세요. 테스트 전 비용 예산 알림과 키 제한 설정을 권장합니다. 현재 버전은 메시지 전송이 단일 브라우저 탭에서 직렬화되며 전체 대화 중 최근 26개 메시지를 모델에 전달합니다. 긴 대화의 영구 요약 기억은 추후 별도 기능이 필요합니다. 웹에서 폴더별 채팅 기록 전체는 저장됩니다.

## 원작 캐릭터 기능

각 대화방의 설정에서 **작품명, 캐릭터 이름, 원작 재현 정도(0~100%), 원작 관련 핵심 설정**, 성향 및 말투를 편집할 수 있습니다. 같은 캐릭터라도 대화별 설정은 독립적으로 저장되며, 변경 사항은 다음 응답부터 반영됩니다. 모델이 원작을 완벽히 알고 있다는 보장은 없으므로 중요한 설정은 직접 적어 주세요.
