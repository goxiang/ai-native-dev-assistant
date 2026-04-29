FROM node:20-alpine

WORKDIR /app
COPY package.json ./
COPY src ./src
COPY public ./public
COPY README.md ./

ENV PORT=4173
EXPOSE 4173

CMD ["npm", "start"]
