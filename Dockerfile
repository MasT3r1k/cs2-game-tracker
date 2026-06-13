# Stage 1: Build Angular Frontend
FROM node:20 AS frontend-build
WORKDIR /app/dashboard

# Copy package.json and package-lock.json first for better caching
COPY dashboard/package*.json ./
RUN npm install

# Copy the rest of the frontend code and build
COPY dashboard/ ./
RUN npm run build

# Stage 2: Setup Node.js Backend
FROM node:20
WORKDIR /app

# Install dependencies for backend
COPY package*.json ./
# Puppeteer can skip downloading Chromium since we just want the Node app to run, unless Chromium is actually needed
ENV PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=true
RUN npm install

# Copy backend source code
COPY . .

# Compile TypeScript to JavaScript for production
RUN npx tsc

# Copy built frontend from Stage 1
# The @angular-devkit/build-angular:application builder outputs to dist/dashboard/browser by default
COPY --from=frontend-build /app/dashboard/dist/dashboard/browser /app/public

# The backend serves from path.join(__dirname, '../../public') which resolves to /public when run from /app/src
# Create a symlink so it works whether it resolves to /app/public or /public
RUN ln -s /app/public /public

# Expose the backend port (default express port seems to be 3000 based on callback URL)
EXPOSE 3000

# Set Node environment to production
ENV NODE_ENV=production

# Start the backend via compiled JavaScript
CMD ["node", "src/index.js"]
