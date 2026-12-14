# Plan: Ajuste de normalización y equivalencias IA en el matcher de ofertas

**Prioridad:** P1 (Alta prioridad / Corrección de motor de alineamiento)  
**Fecha:** 2026-12-14  
**Estado:** Aprobado para implementación  

## Contexto y Objetivo
El motor determinista de análisis de ofertas (`honestAlignmentEngine.ts`) y el constructor de requisitos desde el parser IA (`offerAiParser.ts`) presentan tres brechas que provocan falsos negativos en ofertas de ingeniería de IA (caso observado: *Forward Deployed Engineer - Anthropic*):
1. `buildRequirementsFromParsedOffer` genera `normalizedKey` eliminando espacios (`"agentdevelopment"`, `"promptengineering"`), rompiendo el cruce contra el índice de la bóveda que sí conserva espacios (`normalizeRequirementKey`).
2. `CANONICAL_ALIASES` y `TRANSFERABLE_RULES` carecen de equivalencias reales del dominio LLM/agentes/prompting (`llms`, `agent development`, `prompt engineering`).
3. `buildVaultIndex` no incluye `log.project` al construir `normText` de `logs`.

El objetivo es corregir estos puntos de forma 100% determinista (0 tokens extra, 0 alucinaciones), manteniendo honestidad estricta ante brechas reales.

## Impacto Técnico
- `src/features/offers/services/offerAiParser.ts`: usar `normalizeRequirementKey` en `buildRequirementsFromParsedOffer`.
- `src/features/offers/services/honestAlignmentEngine.ts`:
  - Helper de clave efectiva (`resolveEffectiveRequirementKey`) con fallback para ofertas ya guardadas con `normalizedKey` sin espacios.
  - Ampliar `CANONICAL_ALIASES` (`llms`, `agent development`, `prompt engineering`).
  - Ampliar `TRANSFERABLE_RULES` para el dominio IA/agentes/LLMs.
  - Incluir `log.project` en `buildVaultIndex`.
- `src/features/offers/services/offersCore.test.ts`: pruebas unitarias cubriendo el caso Anthropic (claves con y sin espacios, equivalencias directas, experiencia cercana y brechas reales).

## Plan de Pasos
1. Unificar `normalizedKey` en `offerAiParser.ts` usando `normalizeRequirementKey`.
2. Agregar fallback de clave efectiva en `honestAlignmentEngine.ts` para `findDirectEvidence` y `findTransferableEvidence`.
3. Ampliar `CANONICAL_ALIASES` y `TRANSFERABLE_RULES` con términos verificables del dominio IA/agentes/LLMs.
4. Incluir `log.project` en `buildVaultIndex`.
5. Añadir tests en `offersCore.test.ts` y validar con `npx tsc --noEmit`, `npx vitest run` y `npx vite build`.
6. Mover el plan a `docs/issues/done/`.

## Criterios de Aceptación
- `buildRequirementsFromParsedOffer` produce `normalizedKey` con espacios (`"agent development"`, `"prompt engineering"`).
- Ofertas ya guardadas con `normalizedKey` sin espacios (`"agentdevelopment"`) también hacen match correctamente gracias al fallback.
- `LLMs`, `Agent development` y `Prompt engineering` detectan evidencias reales (`Multi-Agent`, `Google ADK`, `MCP`, `Gemini API`, `LiteLLM`, `RAG`, `AI Gateway`, `system instructions`) o caen en "Experiencia cercana" cuando corresponde, sin inventar habilidades inexistentes.
- `npx tsc --noEmit`, `npx vitest run src/features/offers/services/offersCore.test.ts` y `npx vite build` pasan sin errores.
