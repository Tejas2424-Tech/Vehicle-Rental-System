# Feature: AI Engine (Recommendations, Pricing, Maintenance, Chatbot)

1. **Feature name** — Vehicle recommendations, dynamic pricing suggestions, maintenance
   prediction, and a conversational chatbot.

2. **Purpose** — Smart-assist features: suggest the right vehicle for a cargo job, suggest a
   price to owners, predict maintenance, and answer user questions in-app.

3. **Who can access** — Recommendations & chat: **Public**. Dynamic pricing & maintenance:
   `IsFleetOwner` (own vehicle).

4. **End-to-end workflow**
   - **Recommend:** `POST /ai/recommend/` with cargo/distance/budget/city → service ranks
     vehicles; request + result logged to `AIRecommendation`.
   - **Pricing:** owner GETs a suggestion for a vehicle; POST with `apply:true` updates
     `price_per_day`.
   - **Maintenance:** owner GETs predictions for a vehicle.
   - **Chat:** `POST /ai/chat/` with `message` (+optional `session_key`) → persists
     user/assistant `ChatMessage`s, returns `{session_key, response}`.

5. **Frontend pages** — `src/components/chatbot/ChatbotWidget.jsx` (floating chat); AI calls via
   `aiAPI` in `src/services/api.js`. Pricing/maintenance surfaced in owner vehicle screens.

6. **Backend APIs** — `/api/v1/ai/...` (see [API reference](../03-api-reference.md#ai-engine--apiv1ai)).

7. **DB models** — `AIRecommendation`, `DynamicPricingSuggestion`, `MaintenancePrediction`,
   `ChatSession`, `ChatMessage` (`apps/ai_engine/models.py`).

8. **Business logic** (`apps/ai_engine/views.py`, `services.py`) — logic lives in service
   classes `VehicleRecommendationService`, `DynamicPricingService`,
   `MaintenancePredictionService`, `ChatbotService` (heuristic/rule-based given inputs and
   vehicle stats; not an external LLM call by default). A weekly Celery task
   `run_maintenance_prediction` (Mon 02:00) refreshes predictions.

9. **Validation rules** — chat requires a non-empty `message`; pricing/maintenance require the
   vehicle to belong to the requesting owner; recommendation inputs are optional.

10. **Permissions / role checks** — `AllowAny` (recommend, chat), `IsFleetOwner` + ownership
    (pricing, maintenance).

11. **Notifications triggered** — none directly (maintenance could feed `maintenance_due`, but
    isn't wired).

12. **Events** — none (no WS/email/push); chat persists messages.

13. **Payment flow** — N/A (pricing only updates list price).

14. **Responsible files** — `apps/ai_engine/views.py`, `services.py`, `models.py`, `urls.py`;
    `config/celery.py` (maintenance schedule); frontend `ChatbotWidget.jsx`.

15. **Cross-module interactions** — reads/writes [vehicles](vehicles.md) (pricing,
    maintenance), recommends from the public vehicle pool, logs per-user history.

16. **Edge cases handled** — anonymous users supported (user stored as null); chat session
    get-or-create; recommendation logging tolerant of missing inputs.

17. **Missing validations / possible bugs**
    - **Chatbot response field mismatch.** Backend returns `{session_key, response}` but the
      frontend `ChatbotWidget` reads `data.reply || data.message` and `data.session_id`. As a
      result the bot's reply renders as **undefined** and the session id isn't captured —
      conversation context breaks. (Fix one side: e.g. backend return `reply` + `session_id`,
      or frontend read `response` + `session_key`.)
    - Dynamic pricing `POST apply:true` overwrites `price_per_day` with no history/undo and no
      bounds check.
    - Maintenance/`maintenance_due` notification type exists but isn't fired by the job.
    - Recommendations are heuristic; quality depends entirely on `services.py` rules.

18. **Suggested improvements** — align the chatbot response contract; record applied-price
    history via `DynamicPricingSuggestion.is_applied`; fire `maintenance_due` notifications from
    the weekly job; consider an LLM-backed `ChatbotService` with guardrails; rate-limit the
    public AI endpoints.
