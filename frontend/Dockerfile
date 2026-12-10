FROM node:22-alpine AS development

ARG UID=1000
ARG GID=1000

RUN deluser --remove-home node 2>/dev/null || true \
 && addgroup -g ${GID} app \
 && adduser -D -u ${UID} -G app app \
 && mkdir -p /app /app/dist \
 && chown app:app /app /app/dist

WORKDIR /app
USER app

COPY --chown=app:app package*.json ./
RUN npm ci

COPY --chown=app:app . .

EXPOSE 5173

CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0"]
