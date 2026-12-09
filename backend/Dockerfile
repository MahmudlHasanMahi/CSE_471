FROM node:22-alpine AS development

# Match the host user's UID/GID (passed in from docker-compose)
ARG UID=1000
ARG GID=1000

# The base image already has a "node" user (1000:1000), so remove it first
# to avoid a clash, then create our own user with the host's IDs.
RUN deluser --remove-home node 2>/dev/null || true \
 && addgroup -g ${GID} app \
 && adduser -D -u ${UID} -G app app \
 && mkdir -p /app \
 && chown app:app /app

WORKDIR /app
USER app

COPY --chown=app:app package*.json ./
RUN npm install

COPY --chown=app:app . .

EXPOSE 3000 3001

CMD ["npx", "nest", "start", "core-api", "--watch"]