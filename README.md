# 앱팟 (appot.kr)

운영하던 웹사이트와 앱을 사고파는 중고 장터.

- 회원이 매물을 올리면 관리자가 확인한 뒤 공개된다.
- 구매자는 매물에서 바로 판매자와 채팅한다. 회원 사이의 대금은 앱팟이 받지 않는다. 앱팟이 직접 파는 매물에는 ‘앱팟 직접 판매’ 표시가 붙는다.
- 화면은 React(Vite), 서버는 Node.js(Express, Socket.IO), 자료는 SQLite 파일 하나와 사진 폴더.
- `server/demo/`는 매물 화면 안에서 눌러 보는 미리보기 사이트. 매물의 ‘둘러볼 주소’에 `/demo/폴더이름/`을 적으면 화면 안에 뜬다(관리자 매물만). 화물차 사이트의 상호·전화·주소는 `server/demo/truck/assets/shop.js` 한 곳에서 바꾼다.
- 처음 켤 때 앱팟이 직접 파는 첫 매물이 들어간다(`server/src/setup.js`, 사진은 `server/seed/`). 그 뒤에는 ‘내 앱팟’에서 고친다.

## 내 컴퓨터에서 켜기 (Node.js 22 이상)

```bash
npm run install:all
cp server/.env.example server/.env   # 관리자 아이디와 비밀번호(10자 이상)를 채운다
npm run build && npm start           # http://localhost:3001
npm test                             # 자동 시험
```

## Render 배포

`render.yaml` 에 설정이 있다. 지켜야 할 것 두 가지:

1. **디스크를 꼭 붙인다.** `DATA_DIR`(`/var/data`)에 디스크가 없으면 재배포할 때 회원과 매물이 모두 사라진다.
2. **`ADMIN_LOGIN`, `ADMIN_PASSWORD` 는 Render 화면에서만 입력한다.** 이 저장소는 공개 상태라 파일에 적으면 누구나 볼 수 있다.

도메인 `appot.kr` 은 호스팅케이알에서 관리하며 A 레코드 `216.24.57.1`, `www` CNAME `apppot.onrender.com` 으로 연결돼 있다.
