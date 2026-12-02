# Frontend — build Vite rồi serve static qua nginx + reverse proxy API.
FROM node:22-alpine AS build
WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm ci --no-audit --no-fund

COPY . .
# OpenAPI client cần generated.ts — nếu repo đã commit sẵn thì build thẳng,
# không cần backend sống lúc build image
RUN npm run build

FROM nginx:1.27-alpine AS runtime
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
