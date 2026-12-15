# Stage 1: Build the Vesquex Vite + React SPA
FROM node:22-alpine AS builder
WORKDIR /app

COPY package.json ./
RUN npm install --no-audit --no-fund

COPY . .
RUN npm run build

# Stage 2: Serve static assets with Nginx + SPA routing
FROM nginx:alpine

COPY nginx.conf.template /etc/nginx/nginx.conf.template
COPY --from=builder /app/dist /usr/share/nginx/html

# Spaceship Hyperlift configures container ports via APPLICATION_PORT (defaults to 8080).
# Do not add EXPOSE directives per Spaceship Hyperlift documentation.
CMD ["/bin/sh", "-c", "export NGINX_PORT=${APPLICATION_PORT:-${PORT:-8080}} && envsubst '${NGINX_PORT}' < /etc/nginx/nginx.conf.template > /etc/nginx/conf.d/default.conf && exec nginx -g 'daemon off;'"]
