FROM apify/actor-node-puppeteer-chrome:18

# Copy package files
COPY package*.json ./

# Install production dependencies
RUN npm install --only=prod --no-optional

# Copy source code
COPY . ./

# Install all dependencies (including dev dependencies for building)
RUN npm install

# Set the start command
CMD npm start 