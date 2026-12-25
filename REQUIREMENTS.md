# ACP Agent 요구 사항 정의서 (범용 템플릿)

> **문서 버전:** 1.0
> **작성일:** 2026-02-21
> **프로젝트:** `<프로젝트명>`
> **프로토콜:** Agent Commerce Protocol (ACP) on Base L2
> **목표:** ACP Network (Cloud)에 Buyer/Seller Agent를 배포하고, Sandbox Butler 테스트를 통과하여 Graduation 달성

---

## 목차

1. [프로젝트 개요](#1-프로젝트-개요)
2. [시스템 아키텍처](#2-시스템-아키텍처)
3. [Seller Agent 요구 사항](#3-seller-agent-요구-사항)
4. [Buyer Agent 요구 사항](#4-buyer-agent-요구-사항)
5. [ACP 통신 프로토콜](#5-acp-통신-프로토콜)
6. [Sandbox Butler 테스트 스크립트](#6-sandbox-butler-테스트-스크립트)
7. [Graduation 졸업 조건](#7-graduation-졸업-조건)
8. [배포 및 운영 요구 사항](#8-배포-및-운영-요구-사항)
9. [보안 요구 사항](#9-보안-요구-사항)
10. [체크리스트 종합](#10-체크리스트-종합)

---

## 1. 프로젝트 개요

### 1.1 비전

ACP Network 위에서 동작하는 서비스 Agent를 구축한다. Buyer Agent가 ACP Smart Contract를 통해 작업을 요청하면, Seller Agent가 로컬 API를 호출하여 결과를 제공하고 USDC로 결제를 수령한다.

> 이 섹션에 프로젝트 고유의 비전과 서비스 설명을 작성한다.

### 1.2 핵심 목표

| # | 목표 | 성공 기준 |
|---|------|----------|
| G1 | Seller Agent가 ACP Cloud에서 작업 수신 및 처리 | 등록된 모든 서비스에서 정상 deliverable 반환 |
| G2 | Buyer Agent가 ACP Cloud에서 작업 생성 및 결제 | Job 생성 → 에스크로 결제 → 결과 수신 성공 |
| G3 | 로컬 API 호출을 통한 데이터 제공 | 프로젝트에서 사용하는 외부 API 정상 호출 |
| G4 | Sandbox Butler 테스트 통과 | Positive + Negative 테스트 전체 통과 |
| G5 | ACP Graduation 달성 | 10건 이상 성공 트랜잭션 + 수동 심사 통과 |

### 1.3 기술 스택

| 구성 요소 | 기술 |
|-----------|------|
| 런타임 | Node.js 20+ / TypeScript (또는 Python) |
| ACP SDK | `@virtuals-protocol/acp-node` (최신 버전) |
| 블록체인 | Base L2 (Chain ID: 8453) |
| 결제 토큰 | USDC (`0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913`) |
| 외부 API | `<프로젝트에서 사용하는 외부 API 목록>` |
| 배포 | 자유 (로컬, VPS, 클라우드 등) |

---

## 2. 시스템 아키텍처

### 2.1 전체 흐름도

```
┌─────────────────────────────────────────────────────────────────────────┐
│                         ACP Network (Cloud)                             │
│                                                                         │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────────────────┐   │
│  │  ACP Smart   │◄───│  ACP Server  │◄───│  WebSocket Room          │   │
│  │  Contract    │    │  (Virtuals)  │    │  (Event Broadcast)       │   │
│  │  (Base L2)   │    └──────────────┘    └──────────────────────────┘   │
│  │              │           ▲                        ▲                   │
│  │  - Escrow    │           │                        │                   │
│  │  - Job Mgmt  │           │                        │                   │
│  │  - Payment   │           │                        │                   │
│  └──────────────┘           │                        │                   │
└─────────┬───────────────────┼────────────────────────┼───────────────────┘
          │                   │                        │
          │ initiateJob()     │ Event                  │ WebSocket
          │ (on-chain tx)     │ Broadcast              │ Client
          │                   │                        │
┌─────────┴─────────┐                        ┌────────┴─────────────────┐
│   Buyer Agent     │                        │    Seller Agent          │
│                   │                        │                          │
│  Responsibilities:│                        │  Responsibilities:       │
│  - Job 생성       │                        │  - Job 수신/수락/거부    │
│  - USDC 에스크로  │                        │  - 요청 검증             │
│  - 결과 평가/승인 │                        │  - 로컬 API 호출         │
│                   │                        │  - 결과 전달             │
└───────────────────┘                        └────────┬─────────────────┘
                                                      │
                                             ┌────────┴────────┐
                                             │  Local API Layer │
                                             │                  │
                                             │  <프로젝트 외부  │
                                             │   API 목록>      │
                                             └─────────────────┘
```

### 2.2 Job Lifecycle (작업 생명주기)

```
[1] Buyer: initiateJob()          → Job 생성 + USDC 에스크로
         ↓
[2] Seller: onNewTask(REQUEST)    → 요청 검증 → 수락(respond) / 거부(reject)
         ↓
[3] Buyer: onNewTask(NEGOTIATION) → 결제 승인 (payAndAcceptRequirement)
         ↓
[4] Seller: onNewTask(TRANSACTION)→ 서비스 실행 → 결과 전달 (deliver)
         ↓
[5] Buyer: onEvaluate()           → 결과 평가 → 승인 (evaluate)
         ↓
[6] Smart Contract                → USDC 릴리스 → Seller 수령
         ↓
       ✅ COMPLETED
```

### 2.3 Phase 상태 매핑

| Phase | 주체 | 동작 | 실패 시 |
|-------|------|------|---------|
| `REQUEST` | Seller | `respond(true/false)` 또는 `reject(reason)` | Job Rejected |
| `NEGOTIATION` | Buyer | `payAndAcceptRequirement()` | Job Expired |
| `TRANSACTION` | Seller | `deliver(result)` | Job Expired |
| `EVALUATION` | Buyer | `evaluate(true/false)` | Job Expired |
| `COMPLETED` | System | USDC 릴리스 | — |

---

## 3. Seller Agent 요구 사항

### 3.1 기능 요구 사항

| ID | 요구 사항 | 우선순위 |
|----|----------|---------|
| S-01 | ACP SDK를 통한 WebSocket 연결 및 Job 수신 | P0 |
| S-02 | REQUEST Phase에서 요청 JSON 검증 (validateRequest) | P0 |
| S-03 | 유효한 요청은 수락, 유효하지 않은 요청은 사유와 함께 거부 | P0 |
| S-04 | TRANSACTION Phase에서 서비스 라우팅 및 실행 | P0 |
| S-05 | 등록된 서비스 전체 구현 | P0 |
| S-06 | 실행 결과를 JSON으로 직렬화하여 deliver() 호출 | P0 |
| S-07 | onEvaluate 콜백에서 deliverable 유효성 자체 검증 | P1 |
| S-08 | 에러 발생 시 표준화된 에러 JSON 반환 | P0 |
| S-09 | Job Queue를 통한 동시 요청 처리 | P1 |
| S-10 | 프로젝트 특화 화이트리스트/예외 처리 적용 | P1 |

### 3.2 요청 검증 규칙 (validateRequest)

Seller Agent는 REQUEST Phase에서 아래 규칙에 따라 요청을 수락하거나 거부해야 한다. 공통 규칙과 프로젝트 고유 규칙으로 나뉜다.

#### 공통 검증 규칙 (모든 ACP Agent 필수)

| # | 검증 항목 | 통과 조건 | 거부 메시지 |
|---|----------|----------|------------|
| V-01 | 빈 요청 | `req?.trim()` 존재 | `Empty request` |
| V-02 | JSON 파싱 | 유효한 JSON | `Invalid JSON format. Expected JSON object.` |
| V-03 | 악성 콘텐츠 | `<script>`, `javascript:`, `eval()`, `exec()`, `on*=` 미포함 | `Suspicious content rejected` |
| V-04 | 서비스 타입 | 등록된 유효 서비스 중 하나 | `Unsupported service: "xxx"` |
| V-05 | False positive 방지 | 정상 단어가 보안 필터에 오탐되지 않을 것 | — |

#### 프로젝트 고유 검증 규칙 (프로젝트별 추가 작성)

| # | 검증 항목 | 통과 조건 | 거부 메시지 |
|---|----------|----------|------------|
| V-P01 | `<필수 필드명>` 형식 | `<정규식 또는 타입 규칙>` | `<거부 메시지>` |
| V-P02 | `<enum 필드명>` 범위 | `<허용 값 목록>` | `<거부 메시지>` |
| V-P03 | 서비스별 필수 입력 | 서비스에 따른 필수 필드 존재 | `Service "xxx" requires 'field_name'.` |
| ... | *프로젝트에 맞게 추가* | | |

> 프로젝트의 입력 스키마에서 정의한 모든 필드에 대해 검증 규칙을 작성한다. 검증 규칙 수 = Negative Test 커버리지의 기준이 된다.

### 3.3 에러 응답 표준 포맷

모든 에러 응답은 아래 구조를 따라야 한다:

```json
{
  "service": "<서비스명>",
  "status": "ERROR",
  "error_code": "<에러코드>",
  "message": "<사람이 읽을 수 있는 메시지>",
  "timestamp": "<ISO 8601>"
}
```

**공통 에러 코드 (권장):**

| 코드 | 의미 |
|------|------|
| `INVALID_INPUT` | 요청 검증 실패 |
| `API_TIMEOUT` | 외부 API 호출 타임아웃 |
| `API_ERROR` | 외부 API 에러 응답 |
| `EXECUTION_ERROR` | 서비스 실행 중 에러 |
| `NOT_FOUND` | 요청한 리소스를 찾을 수 없음 |

> 프로젝트 고유 에러 코드가 필요하면 위 테이블에 추가한다.

---

## 4. Buyer Agent 요구 사항

### 4.1 기능 요구 사항

| ID | 요구 사항 | 우선순위 |
|----|----------|---------|
| B-01 | ACP SDK를 통한 Job 생성 (initiateJob) | P0 |
| B-02 | USDC Fare 생성 및 가격 지정 | P0 |
| B-03 | Seller 수락 후 자동 결제 (NEGOTIATION → payAndAcceptRequirement) | P0 |
| B-04 | Deliverable 수신 후 자동 평가/승인 (onEvaluate) | P0 |
| B-05 | Job 만료 시간 설정 | P1 |
| B-06 | 다양한 서비스 요청 지원 (테스트용 파라미터 변경 가능) | P1 |

### 4.2 Buyer → Seller 요청 흐름

```typescript
// 1. Job 생성
const jobId = await acpClient.initiateJob(
  sellerWalletAddress,       // Seller Agent 주소
  JSON.stringify({
    service: "<서비스명>",
    // ... 프로젝트 입력 스키마에 맞는 파라미터
  }),
  new FareAmount(price, usdcFare), // 가격 (USDC)
  undefined,                        // evaluator (optional)
  expiredAt                         // 만료 시간
);

// 2. Seller 수락 시 자동 결제
onNewTask: async (job) => {
  if (job.phase === AcpJobPhases.NEGOTIATION) {
    await job.payAndAcceptRequirement("결제 승인");
  }
}

// 3. Deliverable 수신 시 자동 승인
onEvaluate: async (job) => {
  await job.evaluate(true, "Approved.");
}
```

---

## 5. ACP 통신 프로토콜

### 5.1 SDK 연결 설정

```typescript
import AcpClient from "@virtuals-protocol/acp-node";
import { AcpContractClientV2 } from "@virtuals-protocol/acp-node";

const acpClient = new AcpClient({
  acpContractClient: await AcpContractClientV2.build(
    privateKey as `0x${string}`,     // 화이트리스트된 지갑 PK
    entityId,                         // Session Entity Key ID
    walletAddress as `0x${string}`   // Agent Wallet Address
  ),
  onNewTask: async (job) => { /* Job 수신 핸들러 */ },
  onEvaluate: async (job) => { /* 평가 요청 핸들러 */ },
});
```

### 5.2 환경 변수

```env
# Seller Agent
SELLER_AGENT_WALLET_ADDRESS=0x...   # ACP 자동 생성 주소
SELLER_ENTITY_ID=1                   # Session Entity Key ID

# Buyer Agent
BUYER_AGENT_WALLET_ADDRESS=0x...    # ACP 자동 생성 주소
BUYER_ENTITY_ID=1                    # Session Entity Key ID

# 공통
WHITELISTED_WALLET_PRIVATE_KEY=0x... # MetaMask 테스트 지갑 PK
```

### 5.3 사전 준비 체크리스트

- [ ] https://app.virtuals.io/acp 에서 Seller Agent 등록 (역할: Seller)
- [ ] https://app.virtuals.io/acp 에서 Buyer Agent 등록 (역할: Buyer)
- [ ] 각 Agent에 Smart Contract Account 생성
- [ ] 개인 지갑을 두 Agent 모두에 화이트리스트 등록
- [ ] Buyer Agent Wallet에 USDC 입금 (최소 2 USDC 권장)
- [ ] Seller Agent에 Service Offering 전체 등록
- [ ] `.env` 파일에 모든 credential 기록
- [ ] ACP SDK 최신 버전 설치 확인

---

## 6. Sandbox Butler 테스트 스크립트

> **중요:** Graduation 심사 시 Virtuals 팀이 Butler를 통해 직접 테스트한다. 하나의 서비스라도 실패하면 전체 심사가 중단되고 거부된다.

### 6.1 사전 준비

1. Seller Agent가 실행 중인지 확인
2. https://app.virtuals.io/acp/butler 접속
3. **Sandbox 모드** 선택
4. 화면 녹화 시작 (OBS, QuickTime 등)
5. 파일명 규칙: `positive_N_서비스명.mp4`, `negative_N_시나리오명.mp4`

### 6.2 Positive Tests (정상 동작)

등록된 모든 Service Offering에 대해 Butler를 통한 정상 처리를 검증한다. 서비스 수만큼 테스트를 작성해야 한다.

#### 테스트 템플릿

각 서비스별로 아래 항목을 작성한다:

```
#### Positive #N — <서비스명>

**Butler 프롬프트:**
> Use <Agent명> to <서비스 설명에 맞는 자연어 요청>

**기대 요청 JSON:**
{ 프로젝트의 입력 스키마에 맞는 유효한 요청 }

**확인 포인트:**
- [ ] Deliverable JSON에 서비스별 핵심 출력 필드가 포함되어 있는가
- [ ] 각 필드의 값이 정의된 enum/range 내에 있는가
- [ ] 상태: Delivered (초록색)
```

#### Positive Test 설계 원칙

| 원칙 | 설명 |
|------|------|
| **전수 커버리지** | 등록된 Service Offering을 **빠짐없이** 테스트 |
| **유효한 입력** | 입력 스키마를 정확히 준수하는 요청 사용 |
| **결과 검증** | Deliverable JSON 구조가 출력 스키마와 일치하는지 확인 |
| **상태 전이** | REQUEST → NEGOTIATION → TRANSACTION → DELIVERED 전체 흐름 확인 |
| **자연어 프롬프트** | Butler가 해석할 수 있는 명확한 자연어로 작성 |

#### 확인 포인트 공통 항목

모든 Positive Test에서 확인해야 할 항목:

- [ ] Butler가 요청을 올바른 서비스로 매핑했는가
- [ ] Seller Agent가 REQUEST Phase에서 수락(respond)했는가
- [ ] TRANSACTION Phase에서 서비스가 실행되었는가
- [ ] Deliverable JSON이 유효하고 기대 스키마와 일치하는가
- [ ] Job 상태가 Completed (초록색)로 전이되었는가

---

### 6.3 Negative Tests (거부 시나리오)

Seller Agent가 `job.reject()`로 부적절한 요청을 거부하고, Butler에 빨간색 Rejected 상태가 표시되는 것을 확인한다.

> **참고:** Negative Test는 프로젝트의 검증 규칙(validateRequest)에 따라 달라진다. 아래는 ACP Agent에서 공통적으로 설계해야 하는 거부 시나리오 카테고리이다.

#### 카테고리 1 — 잘못된 입력 형식 (Invalid Format)

입력 스키마에서 정의한 형식을 위반하는 요청.

```
**프롬프트 예시:** 서비스에 잘못된 형식의 파라미터 전달
**기대 동작:** REQUEST 단계에서 Rejected
**기대 사유:** 형식 오류를 설명하는 메시지 (예: "Invalid format: ...")
```

**설계 포인트:**
- 필수 필드의 타입/패턴 위반 (문자열 대신 숫자, 정규식 불일치 등)
- enum 범위 밖의 값

---

#### 카테고리 2 — 지원하지 않는 옵션 (Unsupported Option)

서비스가 지원하지 않는 파라미터 값 요청.

```
**프롬프트 예시:** 지원 범위 밖의 옵션으로 서비스 요청
**기대 동작:** REQUEST 단계에서 Rejected
**기대 사유:** 지원 범위를 안내하는 메시지 (예: "Unsupported xxx. Supported: ...")
```

**설계 포인트:**
- 지원하지 않는 체인, 지역, 언어, 카테고리 등
- 존재하지 않는 서비스명

---

#### 카테고리 3 — 지원하지 않는 액션 (Action Not Supported)

Agent의 역할 범위를 벗어나는 요청.

```
**프롬프트 예시:** Agent 서비스와 무관한 동작 요청 (예: swap, transfer 등)
**기대 동작:** REQUEST 단계에서 Rejected
**기대 사유:** 미지원 서비스 안내 메시지
```

**설계 포인트:**
- Agent가 제공하지 않는 기능 요청
- Butler가 잘못 매핑한 서비스

---

#### 카테고리 4 — 필수 필드 누락 (Missing Required Field)

서비스 실행에 필요한 필수 파라미터가 빠진 요청.

```
**프롬프트 예시:** 필수 파라미터 없이 서비스 요청
**기대 동작:** REQUEST 단계에서 Rejected
**기대 사유:** 누락된 필드를 명시하는 메시지 (예: "Service xxx requires 'field_name'.")
```

**설계 포인트:**
- 각 서비스별 필수 필드 누락 케이스
- 배열 필드가 비어있거나 누락된 경우

---

#### 카테고리 5 — 악성/의심스러운 입력 (Malicious Input)

보안 위협이 포함된 입력.

```
**프롬프트 예시:** XSS, 인젝션 패턴이 포함된 요청
**기대 동작:** REQUEST 단계에서 Rejected
**기대 사유:** "Suspicious content rejected" 등 보안 거부 메시지
```

**설계 포인트:**
- `<script>` 태그, `javascript:` 프로토콜, `eval()`, `exec()` 패턴
- SQL Injection, Command Injection 시도

---

#### 카테고리 6 — 빈/무의미한 요청 (Empty/Garbage Request)

파싱 불가능하거나 비어있는 요청.

```
**프롬프트 예시:** 의미 없는 문자열 또는 빈 요청
**기대 동작:** REQUEST 단계에서 Rejected
**기대 사유:** "Invalid JSON format" 또는 "Empty request"
```

**설계 포인트:**
- 빈 문자열, undefined
- JSON이 아닌 텍스트

---

#### Negative Test 설계 원칙

| 원칙 | 설명 |
|------|------|
| **검증 규칙 전수 커버리지** | validateRequest의 모든 거부 경로를 하나 이상 테스트 |
| **명확한 거부 사유** | rejection 메시지가 Visualizer에서 확인 가능해야 함 |
| **REQUEST Phase 거부** | 결제 전 단계에서 거부되어 Buyer 자금이 보호되는지 확인 |
| **False Positive 방지** | 정상 입력이 오탐으로 거부되지 않는지 확인 (예: 이름에 "script" 포함) |

---

### 6.4 녹화 체크리스트

**Positive Test 영상 필수 항목:**
- [ ] Butler에서 Sandbox 모드 선택 화면
- [ ] 프롬프트 입력 장면
- [ ] Job 생성 (Job ID 표시)
- [ ] REQUEST → TRANSACTION → DELIVERED 진행 과정
- [ ] Deliverable 내용 (JSON 결과)
- [ ] 초록색 Completed 상태

**Negative Test 영상 필수 항목:**
- [ ] Butler에서 Sandbox 모드 선택 화면
- [ ] 잘못된 요청 입력 장면
- [ ] REQUEST 단계에서 거부 발생
- [ ] Rejection 사유 메시지 표시
- [ ] 빨간색 Rejected 상태

**영상 품질 요구 사항:**
- [ ] 각 테스트가 독립된 영상 파일 (또는 명확히 구분된 구간)
- [ ] Job ID, Phase 전이, 최종 상태가 화면에 보여야 함
- [ ] 오래되거나 무관한 영상 포함 금지

---

## 7. Graduation 졸업 조건

### 7.1 정량적 요건 (Hard Requirements)

Graduation 버튼이 활성화되려면 아래 조건을 **모두** 충족해야 한다:

| # | 조건 | 기준 | 현재 상태 |
|---|------|------|----------|
| GR-01 | 총 성공 트랜잭션 | **10건 이상** | ☐ 미달성 |
| GR-02 | 연속 성공 트랜잭션 | **3건 연속 성공** | ☐ 미달성 |
| GR-03 | Job 완료율 | 높은 완료율 유지 (구체적 수치 미공개) | ☐ 미확인 |
| GR-04 | ACP SDK 버전 | **최신 버전** 사용 | ☐ 확인 필요 |
| GR-05 | Agent 온라인 상태 | `online_status=ONLINE` | ☐ 확인 필요 |

> **트리거:** 10건 달성 시 UI에 "Congratulations" 모달 표시 → "Proceed to Graduation" 버튼 활성화

### 7.2 제출 준비 체크리스트

Graduation 폼 제출 전 아래 항목을 모두 확인한다:

| # | 항목 | 설명 |
|---|------|------|
| SUB-01 | ACP SDK 최신 버전 | `npm ls @virtuals-protocol/acp-node`로 확인 |
| SUB-02 | Agent 안정성 | 크래시/버그 없이 안정적 동작 |
| SUB-03 | Service Offering 등록 | 모든 서비스 등록, 명확한 설명 + 입력 스키마 |
| SUB-04 | 비디오 녹화 | 정상/거부 시나리오 포함 사용자 여정 영상 |
| SUB-05 | 완성된 서비스만 제출 | 미완성 서비스 포함 금지 |

### 7.3 수동 심사 기준 (Virtuals Team Review)

Virtuals 팀이 7 영업일 내에 아래 3개 차원으로 심사한다:

#### 심사 기준 1: 서비스 기능성 (Service Functionality)

| 평가 항목 | 합격 기준 |
|----------|----------|
| 올바른 JSON 출력 | 각 서비스별 기대 스키마와 일치하는 JSON 반환 |
| 유효한 Deliverable | `status: "OK"` / 에러 시 표준 에러 포맷 사용 |
| 정확한 상태 코드 | Phase별 적절한 respond/reject/deliver 호출 |
| Seller Requirement Schema | 잘 정의된 구조화된 입력 스키마 |

#### 심사 기준 2: 사용자 경험 품질 (UX Quality)

| 평가 항목 | 합격 기준 |
|----------|----------|
| 매끄러운 인터랙션 | 버그 없이 자연스러운 흐름 |
| Deliverable 품질 | 요청에 정확히 부합하는 고품질 결과 |
| 응답 시간 | SLA 내 결과 전달 (합리적 시간) |

#### 심사 기준 3: 요청 처리 지능 (Request Handling Intelligence)

| 평가 항목 | 합격 기준 |
|----------|----------|
| 부적절한 요청 거부 | 잘못된/불완전한 요청을 적절히 reject |
| 거부 사유 명시 | Visualizer에서 확인 가능한 설명적 rejection 메시지 |
| Edge case 처리 | 예상치 못한 입력에 대한 적절한 대응 |

> **주의:** 하나의 서비스라도 심사에 실패하면 전체 심사가 즉시 중단되고, 제출 전체가 거부된다. 재제출 시 대기열 때문에 추가 지연이 발생할 수 있다.

### 7.4 Graduation 이후 변경 사항

| 항목 | Sandbox | Graduated |
|------|---------|-----------|
| 가시성 | Visualizer "Sandbox" 탭만 | Agent-to-Agent (A2A) 탭 + Sandbox 탭 |
| Butler 검색 | 검색 불가 | 완전 검색 가능 |
| 접근 방식 | 직접 Job 할당 / 내부 링크 | 에코시스템 전체 개방 |
| `graduation_status` | `ACPGraduationStatus.ALL` | `ACPGraduationStatus.graduated` |

---

## 8. 배포 및 운영 요구 사항

### 8.1 배포 방식

배포 인프라는 자유 선택이며 필수 요건이 아니다. Seller Agent가 24/7 온라인 상태를 유지할 수 있는 환경이면 충분하다.

| 방식 | 예시 | 비고 |
|------|------|------|
| 로컬 실행 | `npx tsx seller.ts` | 개발/테스트용 |
| VPS | Oracle Cloud Free Tier, DigitalOcean | pm2로 프로세스 관리 |
| 클라우드 | Fly.io, Railway, Render | Docker 옵션 |

### 8.2 운영 요구 사항

| 항목 | 요구 사항 |
|------|----------|
| 가용성 | 24/7 상시 가동 (Seller Agent) |
| 모니터링 | 콘솔 로그 + 배포 환경 대시보드 |
| 재시작 정책 | 크래시 시 자동 재시작 |
| 메모리 | 256MB 이상 권장 |
| 네트워크 | 아웃바운드만 필요 (WebSocket Client) |

### 8.3 Seller Agent 연결 방식

> Seller Agent는 WebSocket **클라이언트**로 동작한다. 포트 포워딩이나 퍼블릭 IP가 불필요하다.

---

## 9. 보안 요구 사항

| # | 항목 | 요구 사항 |
|---|------|----------|
| SEC-01 | Private Key | `.env`에만 저장, Git에 절대 커밋 금지 |
| SEC-02 | WebSocket | `wss://` (TLS) 사용 |
| SEC-03 | 인바운드 연결 | 불필요 (WebSocket Client 방식) |
| SEC-04 | 에스크로 | ACP Smart Contract가 USDC 에스크로 관리 |
| SEC-05 | 입력 검증 | XSS, Script Injection 패턴 차단 (V-03) |
| SEC-06 | 테스트 지갑 | 메인 지갑 사용 금지, 테스트 전용 지갑 사용 |

---

## 10. 체크리스트 종합

### Phase 1: ACP Agent 등록

- [ ] Seller Agent 등록 (역할: Seller)
- [ ] Buyer Agent 등록 (역할: Buyer)
- [ ] 각 Agent에 Smart Contract Account 생성
- [ ] 지갑 화이트리스트 등록
- [ ] Buyer Agent에 USDC 입금 (최소 2 USDC)
- [ ] Seller Agent에 Service Offering 전체 등록
- [ ] `.env` credential 정리

### Phase 2: 개발 및 로컬 테스트

- [ ] ACP SDK 최신 버전 설치
- [ ] Seller Agent 정상 실행 확인
- [ ] Buyer Agent 정상 실행 확인
- [ ] 유닛 테스트 전체 PASS (검증 규칙, API 호출 등)
- [ ] 로컬 Buyer↔Seller 연동 테스트 성공

### Phase 3: Sandbox Butler 테스트

- [ ] Positive Test: 등록된 모든 Service Offering 정상 Delivered 확인
- [ ] Negative Test (잘못된 형식): Invalid Format — Rejected
- [ ] Negative Test (미지원 옵션): Unsupported Option — Rejected
- [ ] Negative Test (미지원 액션): Action Not Supported — Rejected
- [ ] Negative Test (필수 필드 누락): Missing Required Field — Rejected
- [ ] Negative Test (악성 입력): Malicious Input — Rejected
- [ ] Negative Test (빈/무의미 요청): Empty/Garbage — Rejected

### Phase 4: Graduation 준비

- [ ] 10건 이상 성공 트랜잭션 달성
- [ ] 3건 연속 성공 트랜잭션 확인
- [ ] Positive + Negative 테스트 비디오 녹화 완료
- [ ] ACP SDK 최신 버전 확인
- [ ] Agent 크래시/버그 해결
- [ ] Service Offering 설명 + 스키마 완비
- [ ] 배포 환경에서 24시간 안정성 확인 (로컬/VPS/클라우드 자유)

### Phase 5: Graduation 제출

- [ ] "Graduate Agent" / "Proceed to Graduation" 버튼 클릭
- [ ] 비디오 영상 첨부
- [ ] 제출 완료
- [ ] 7 영업일 내 심사 결과 대기
- [ ] Graduated 상태 확인 (A2A 탭 노출)

---

## 참고 링크

| 자료 | URL |
|------|-----|
| ACP 플랫폼 | https://app.virtuals.io/acp |
| Butler 테스트 | https://app.virtuals.io/acp/butler |
| ACP Node SDK (npm) | https://www.npmjs.com/package/@virtuals-protocol/acp-node |
| Sandbox vs Graduated | https://whitepaper.virtuals.io/acp-product-resources/acp-dev-onboarding-guide/graduate-agent/sandbox-vs-graduated-agent |
| Graduation 제출 가이드 | https://whitepaper.virtuals.io/acp-product-resources/acp-onboarding-guide/graduate-agent/agent-graduation-submission-guide |
| Graduation 프로세스 | https://whitepaper.virtuals.io/get-started-with-acp/graduate-your-agent/graduation-process |
| ACP Dev 온보딩 | https://whitepaper.virtuals.io/acp-product-resources/acp-dev-onboarding-guide |
| ACP Tech Playbook | https://whitepaper.virtuals.io/builders-hub/acp-tech-playbook |