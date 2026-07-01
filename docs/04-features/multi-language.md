# Feature: Multi-Language (i18n)

1. **Feature name** — Internationalization of the SPA in English, Hindi, and Marathi with a
   user-facing language selector.

2. **Purpose** — Serve India's multilingual user base; persist the chosen language; keep all
   static UI text translatable while leaving backend/dynamic data as-is.

3. **Who can access** — Everyone (public and authenticated). The selector appears in the public
   navbar and the dashboard header.

4. **End-to-end workflow** — On load, `i18next-browser-languagedetector` reads
   `localStorage.fleetora_lang` (then browser language), defaulting to `en`. The user picks a
   language in the selector → `i18n.changeLanguage(code)` → choice persisted to `localStorage`.

5. **Frontend pages/components** — `src/i18n/index.js` (init), `src/main.jsx` (`import './i18n'`),
   `src/components/common/LanguageSelector.jsx` (globe dropdown, `light` variant), used in
   `Navbar.jsx` and `DashboardLayout.jsx`. Every page consumes `useTranslation()`'s `t()`.

6. **Backend APIs** — none (purely client-side). Note `USE_I18N` is on in Django but no server
   i18n library is wired.

7. **DB models** — none.

8. **Business logic** — config in `src/i18n/index.js`: `fallbackLng:'en'`,
   `supportedLngs:['en','hi','mr']`, detector `order:['localStorage','navigator']`,
   `lookupLocalStorage:'fleetora_lang'`, `interpolation.escapeValue:false`. Translations in
   `src/i18n/locales/{en,hi,mr}.json`, organized into ~20 namespaces (`auth`, `customer`,
   `fleetOwner`, `driver`, `admin`, `vehicles`, `bookings`, `tracking`, `chatbot`, `nav`,
   `common`, `status`, `roles`, `pagination`, `language`, etc.). Patterns: interpolation
   `t('key',{name})`, pluralization (`_one`/`_other` + `{count}`), dynamic status keys
   ``t(`status.${value}`, {defaultValue: value.replace(/_/g,' ')})``.

9. **Validation rules** — unsupported languages fall back to `en`; missing keys fall back to the
   `en` value / `defaultValue`.

10. **Permissions / role checks** — none.

11. **Notifications triggered** — none.

12. **Events** — none (language change is local state + `localStorage`).

13. **Payment flow** — N/A.

14. **Responsible files** — `src/i18n/index.js`, `src/i18n/locales/en.json|hi.json|mr.json`,
    `src/components/common/LanguageSelector.jsx`, `src/main.jsx`; `t()` usage across all pages.

15. **Cross-module interactions** — touches every UI surface; zod validation messages were moved
    inside components so they can call `t()`.

16. **Edge cases handled** — intentional non-translations: example/format placeholders
    (`MH01AB1234`, `Mumbai`, `you@example.com`), brand/proper nouns (Fleetora, Razorpay),
    dynamic backend content (vehicle/user names, addresses, booking numbers), and units
    (km/h, MT, ₹, cc).

17. **Missing validations / possible bugs**
    - **Backend-generated strings are English-only** — notification titles/messages, email
      bodies, and API error messages aren't localized (the SPA can't translate server text it
      doesn't have keys for).
    - Hindi/Marathi strings are machine-assisted and warrant a native-speaker proofread.
    - No locale-aware number/currency/date formatting layer (manual `toLocaleString('en-IN')`
      in places).

18. **Suggested improvements** — localize backend output via `NotificationTemplate` per-language
    + Django i18n for emails; add `react-intl`/`Intl` formatting for currency/dates; have a
    native speaker review `hi.json`/`mr.json`; add a CI check that all three locale files share
    the same key set.
