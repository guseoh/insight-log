# insight-log

- `backend/` — Java 21, Spring Boot, Gradle Wrapper
- `frontend/` — Next.js App Router, TypeScript, Tailwind CSS
- `docker/mysql/init/` — MySQL 초기화 SQL을 추가할 위치

## 로컬 실행

Git, Docker Compose, JDK 21, Node.js 22.13 이상(22.x LTS 기준) 및 npm이 필요합니다.
PowerShell에서 프로젝트 루트 기준으로 실행합니다.

```powershell
docker compose up -d --wait
```

백엔드 터미널에서 실행합니다.

```powershell
cd backend
.\gradlew.bat bootRun
```

별도 프런트엔드 터미널에서 실행합니다.

```powershell
cd frontend
Copy-Item .env.example .env.local
npm ci
npm run dev
```

- 프런트엔드 — http://localhost:3000
- 백엔드 상태 — http://localhost:8080/api/v1/health
- MySQL — localhost:3306, 데이터베이스 `insightlog`

MySQL은 데이터 볼륨을 처음 초기화할 때만 `docker/mysql/init/`의 SQL을 실행합니다.
Hibernate는 시작 시 매핑된 스키마를 검증합니다.

## 검증

MySQL이 기동된 상태에서 `backend/`에서 `.\gradlew.bat clean test`를 실행합니다.
`frontend/`에서 `npm run build`와 `npm run lint`를 실행합니다.
