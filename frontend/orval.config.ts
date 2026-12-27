import { defineConfig } from 'orval'

// The integrated OpenAPI document omits standalone auth. Generate its public
// project link separately so it cannot replace the main client.
const linkInput = process.env.ORVAL_SKILLBRIDGE_INPUT
export default defineConfig({
  ...(linkInput ? {
    skillbridgeLink: {
      input: { target: linkInput, filters: { tags: ['SkillBridge'], schemas: [/^SkillBridge/] } },
      output: {
        target: 'src/api/skillbridge-link.generated.ts',
        client: 'axios' as const,
        override: { mutator: { path: 'src/api/instance.ts', name: 'apiInstance' } },
      },
    },
  } : {}),
  teamworkspace: {
    input: process.env.ORVAL_INPUT ?? 'http://localhost:5215/openapi/v1.json',
    output: {
      target: 'src/api/generated.ts',
      client: 'axios',
      override: {
        mutator: {
          path: 'src/api/instance.ts',
          name: 'apiInstance',
        },
      },
    },
  },
})
