# Backend Dockerfile
FROM node:18-alpine

WORKDIR /app

# Copy shared package first (if using workspace)
# Since we are in a monorepo, let's assume we copy the whole root or just relevant parts
# For simplicity, we'll copy the current directory if it's the backend
# But we need 'shared' too.

COPY package*.json ./
COPY tsconfig.json ./
RUN npm install

COPY src ./src
COPY migrations ./migrations

# Assuming shared is in ../shared
# In a real monorepo setup, you'd use Docker contexts or build the shared package first.

EXPOSE 3000

CMD ["npm", "run", "dev"]
