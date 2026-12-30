# MOVEAN AI Worker

This Worker is the private server-side inference gateway used by the MOVEAN web app.

- Public health endpoint: `GET /health`
- Chat endpoint: `POST /api/chat`
- Runtime: Cloudflare Workers
- Inference: Cloudflare Workers AI binding named `AI`
- Model: `@cf/meta/llama-3.3-70b-instruct-fp8-fast`

## Request

```json
{
  "messages": [
    { "role": "user", "content": "Recommend a spoiler-free science-fiction film." }
  ]
}
```

Successful responses contain `reply` and `model`. Errors return a safe message and an HTTP status.

## Safeguards

- The system prompt is server-side and cannot be overridden by browser messages.
- Only user and assistant messages are accepted.
- The request is limited to 16 messages, with each message truncated to 5,000 characters.
- The worker applies a lightweight per-IP, per-isolate request throttle.
- Responses are marked `no-store`; the Worker does not persist chat contents.
- Spoilers are avoided by default.

The per-isolate throttle is a basic abuse guard, not a globally consistent quota. For a larger public launch, add a centrally enforced rate limit before increasing traffic.

## Deployment

The production Worker is `movean-ai` at:

`https://movean-ai.shabestaniarmia6.workers.dev`

The deployed Worker has an AI binding named `AI`. Keep this source file in sync with the deployed script when making future changes.
