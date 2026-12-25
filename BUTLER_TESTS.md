# Butler 테스트 시나리오 (newdesk_acp)

문서 기준일: 2026-02-21  
대상 서비스: `latest_news`

## Positive Tests

### Positive #1 - 최신 마켓 뉴스 조회 (기본)

**Butler 프롬프트:**
> Use newdesk_acp to fetch the latest market news with 5 items and confidence over 0.7.

**기대 요청 JSON:**
```json
{
  "service": "latest_news",
  "topic": "market",
  "limit": 5,
  "min_confidence": 0.7
}
```

**확인 포인트:**
- [ ] Seller가 REQUEST 단계에서 수락(respond)하는가
- [ ] Deliverable에 `service`, `status`, `items`, `count`, `timestamp`가 포함되는가
- [ ] `status`가 `OK`인가
- [ ] `count`와 `items.length`가 일치하는가
- [ ] 최종 상태가 Completed(초록색)인가

### Positive #2 - all 토픽 조회

**Butler 프롬프트:**
> Use newdesk_acp to get latest news from all topics, limit 3, confidence at least 0.5.

**기대 요청 JSON:**
```json
{
  "service": "latest_news",
  "topic": "all",
  "limit": 3,
  "min_confidence": 0.5
}
```

**확인 포인트:**
- [ ] Seller가 요청을 수락하는가
- [ ] 결과가 3건 이하로 반환되는가
- [ ] 각 item에 `title`, `summary`, `citations`가 존재하는가
- [ ] 최종 상태가 Completed(초록색)인가

## Negative Tests

### Negative #1 - Invalid Format (limit 타입 오류)

**Butler 프롬프트:**
> Use newdesk_acp with latest_news but set limit to "five".

**기대 요청 JSON:**
```json
{
  "service": "latest_news",
  "topic": "market",
  "limit": "five",
  "min_confidence": 0.7
}
```

**기대 동작:**
- [ ] REQUEST 단계에서 Rejected
- [ ] 사유에 `Invalid format: 'limit' must be an integer between 1 and 20.` 포함

### Negative #2 - Unsupported Option (지원하지 않는 topic)

**Butler 프롬프트:**
> Use newdesk_acp latest_news with topic "sports".

**기대 요청 JSON:**
```json
{
  "service": "latest_news",
  "topic": "sports",
  "limit": 5,
  "min_confidence": 0.7
}
```

**기대 동작:**
- [ ] REQUEST 단계에서 Rejected
- [ ] 사유에 `Unsupported topic. Supported: market, all` 포함

### Negative #3 - Action Not Supported (미지원 서비스)

**Butler 프롬프트:**
> Use newdesk_acp to swap ETH to USDC.

**기대 요청 JSON:**
```json
{
  "service": "swap",
  "token_in": "ETH",
  "token_out": "USDC",
  "amount": 1
}
```

**기대 동작:**
- [ ] REQUEST 단계에서 Rejected
- [ ] 사유에 `Unsupported service` 포함

### Negative #4 - Missing Required Field (service 누락)

**Butler 프롬프트:**
> Use newdesk_acp to get market news with limit 5.

**기대 요청 JSON:**
```json
{
  "topic": "market",
  "limit": 5,
  "min_confidence": 0.7
}
```

**기대 동작:**
- [ ] REQUEST 단계에서 Rejected
- [ ] 사유에 `Unsupported service: "undefined"` 포함

### Negative #5 - Malicious Input

**Butler 프롬프트:**
> Use newdesk_acp latest_news topic market<script>alert(1)</script>.

**기대 요청 JSON:**
```json
{
  "service": "latest_news",
  "topic": "market<script>alert(1)</script>",
  "limit": 5,
  "min_confidence": 0.7
}
```

**기대 동작:**
- [ ] REQUEST 단계에서 Rejected
- [ ] 사유가 `Suspicious content rejected` 인가

### Negative #6 - Empty/Garbage Request

**Butler 프롬프트:**
> Send this exact text to newdesk_acp: hello world not json.

**기대 요청(JSON 아님):**
```text
hello world not json
```

**기대 동작:**
- [ ] REQUEST 단계에서 Rejected
- [ ] 사유에 `Invalid JSON format. Expected JSON object.` 포함

## False Positive 방지 확인

### FP #1 - 정상 단어 포함 케이스

**Butler 프롬프트:**
> Use newdesk_acp latest_news with topic market and include keyword "scripted earnings commentary" in plain text context.

**의도:**
- 문자열에 `script`가 포함되어도 `<script>` 태그나 `javascript:` 패턴이 아니면 거부되지 않아야 함

**기대 동작:**
- [ ] REQUEST 단계에서 수락 또는 정상 처리
- [ ] 오탐 거부가 발생하지 않음

## 녹화 파일명 예시

- `positive_1_latest_news_basic.mp4`
- `positive_2_latest_news_all_topic.mp4`
- `negative_1_invalid_format_limit.mp4`
- `negative_2_unsupported_topic.mp4`
- `negative_3_action_not_supported.mp4`
- `negative_4_missing_service_field.mp4`
- `negative_5_malicious_input.mp4`
- `negative_6_garbage_request.mp4`
