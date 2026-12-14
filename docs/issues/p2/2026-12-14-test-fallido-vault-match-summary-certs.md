# P2: Test fallido `buildVaultMatchSummary` (certifications) en `offersCore.test.ts`

**Prioridad:** P2
**Fecha:** 2026-12-14
**Estado:** Backlog — detectado como hallazgo secundario

## Contexto
Durante la validación del issue `2026-12-14-editar-perfil-y-location-cv-extractor` (`bun test`: 197 pass / 1 fail), falla:

- `offerAiParser -> VaultMatchSummary & aiUsage telemetry > builds deterministic VaultMatchSummary excluding deleted logs and deduping skills`
- Aserción: `src/features/offers/services/offersCore.test.ts:510` → `expect(summary.certifications.map((c) => c.id)).toEqual(["cert-1"])` (diff: Expected -1 / Received +1).

El fallo no se relaciona con los archivos de ese issue (`offers` no importa `localCvExtractor` ni `cvImportMapper`). Puede tener que ver con cambios en curso del plan P1 `unified-ai-parse-and-semantic-match` o con `OfferHonestReviewPanel.tsx` (modificado y sin commit).

## Plan
1. Ver la evidencia: valor recibido frente al esperado en `summary.certifications` y el diff reciente de `buildVaultMatchSummary`.
2. Clasificar el fallo (A/B/C) según AGENTS.md antes de tocar el test.

## Criterios de aceptación
- [ ] Causa raíz documentada y clasificada.
- [ ] `bun test` en verde.
