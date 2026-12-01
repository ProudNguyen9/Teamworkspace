import { defineConfig } from 'orval'

export default defineConfig({
  teamworkspace: {
    input: 'http://localhost:5215/openapi/v1.json',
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
