# Development image runs the Vite dev server with HMR on port 5174
FROM node:20-alpine

WORKDIR /app

# Install dependencies first for a cache-friendly layer.
COPY package*.json ./
RUN npm install

# Copy source (node_modules excluded via .dockerignore)
COPY . .

EXPOSE 5174

CMD ["npm", "run", "dev"]
