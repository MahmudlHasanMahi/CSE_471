
FROM node:22-alpine AS development

WORKDIR /app

COPY package*.json ./

RUN npm install

COPY . .

EXPOSE 3000 3001

CMD ["npx", "nest", "start", "core-api", "--watch"]
