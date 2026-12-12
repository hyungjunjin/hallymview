# HallymView 🗺️

**uhdiro** 스타일의 **한림대학교 건물·강의실 위치 찾기** 웹 앱입니다.
**네이버 지도 API v3 (NCP Maps)** 기반으로 제작되었으며, API 키 설정 전에도 즉시 테스트할 수 있는 폴백 지도를 함께 지원합니다.

## 주요 기능
- **강의실 번호 자동 해석**: `1210` → `1관 공학관(성호관) 2층 10호`, `8433` → `8관 생명과학관 4층 33호`, `10305` → `10관 사회·경영1관 3층 05호`
- **건물명·별칭·초성·시설 통합 검색**: `공학관`, `성호관`, `CLC`, `ㄱㅎㄱ`, `도서관`, `학식`, `GS25`, `기숙사`, `블루포트` 등
- **네이버 지도 v3 연동**: 번호 핀 마커, 일반/위성/하이브리드 지도 전환, GPS 내 위치, 캠퍼스 내 도보 거리·예상 시간(언덕 보정)·경로선, 네이버 지도 길찾기 딥링크
- **편의 기능**: 카테고리 필터 칩, 즐겨찾기, 최근 검색, 건물 위치 링크 공유, 신입생용 강의실 번호 가이드

## 실행 방법

```bash
npm install
cp .env.example .env
# .env에 Naver Cloud Platform Maps Client ID 입력:
# VITE_NAVER_MAP_CLIENT_ID=발급받은_클라이언트_ID

npm run dev
```

## 배포 (Vercel / Docker)
- **Vercel**: GitHub 레포(`hyungjunjin/hallymview`) 연결 후 환경변수 `VITE_NAVER_MAP_CLIENT_ID` 등록
- **Docker**:
  ```bash
  docker compose up -d --build
  # http://127.0.0.1:8081 접속
  ```
