import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from "node:http";
import fs from "node:fs";
import path from "node:path";
import { URL, fileURLToPath } from "node:url";

import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { SSEServerTransport } from "@modelcontextprotocol/sdk/server/sse.js";
import {
  CallToolRequestSchema,
  ListResourceTemplatesRequestSchema,
  ListResourcesRequestSchema,
  ListToolsRequestSchema,
  ReadResourceRequestSchema,
  type CallToolRequest,
  type ListResourceTemplatesRequest,
  type ListResourcesRequest,
  type ListToolsRequest,
  type ReadResourceRequest,
  type Resource,
  type ResourceTemplate,
  type Tool,
} from "@modelcontextprotocol/sdk/types.js";
import { z } from "zod";

type SkincareWidget = {
  id: string;
  title: string;
  templateUri: string;
  invoking: string;
  invoked: string;
  html: string;
  responseText: string;
};

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..", "..");
const ASSETS_DIR = path.resolve(ROOT_DIR, "assets");

// MIME types for static files
const MIME_TYPES: Record<string, string> = {
  ".html": "text/html",
  ".js": "application/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".map": "application/json",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
};

function serveStaticFile(
  filePath: string,
  res: ServerResponse,
  req?: IncomingMessage
): boolean {
  try {
    const fullPath = path.join(ASSETS_DIR, filePath);

    // Security: prevent directory traversal
    if (!fullPath.startsWith(ASSETS_DIR)) {
      return false;
    }

    if (!fs.existsSync(fullPath) || !fs.statSync(fullPath).isFile()) {
      return false;
    }

    const ext = path.extname(fullPath).toLowerCase();
    const mimeType = MIME_TYPES[ext] || "application/octet-stream";
    let content = fs.readFileSync(fullPath);

    // For HTML files, dynamically replace URLs with current host
    if (ext === ".html" && req) {
      const host = req.headers.host || "localhost:8001";
      const protocol = host.includes("ngrok") ? "https" : "http";
      const baseUrl = `${protocol}://${host}`;

      let htmlContent = content.toString("utf8");
      // Replace localhost URLs with current host
      htmlContent = htmlContent.replace(/http:\/\/localhost:\d+/g, baseUrl);
      content = Buffer.from(htmlContent, "utf8");
    }

    res.writeHead(200, {
      "Content-Type": mimeType,
      "Content-Length": content.length,
      "Access-Control-Allow-Origin": "*",
      "Cache-Control": "public, max-age=3600",
    });
    res.end(content);
    return true;
  } catch (error) {
    console.error("Error serving static file:", error);
    return false;
  }
}

function readWidgetHtml(componentName: string): string {
  if (!fs.existsSync(ASSETS_DIR)) {
    throw new Error(
      `Widget assets not found. Expected directory ${ASSETS_DIR}. Run "pnpm run build" before starting the server.`
    );
  }

  const directPath = path.join(ASSETS_DIR, `${componentName}.html`);
  let htmlContents: string | null = null;

  if (fs.existsSync(directPath)) {
    htmlContents = fs.readFileSync(directPath, "utf8");
  } else {
    const candidates = fs
      .readdirSync(ASSETS_DIR)
      .filter(
        (file) => file.startsWith(`${componentName}-`) && file.endsWith(".html")
      )
      .sort();
    const fallback = candidates[candidates.length - 1];
    if (fallback) {
      htmlContents = fs.readFileSync(path.join(ASSETS_DIR, fallback), "utf8");
    }
  }

  if (!htmlContents) {
    throw new Error(
      `Widget HTML for "${componentName}" not found in ${ASSETS_DIR}. Run "pnpm run build" to generate the assets.`
    );
  }

  return htmlContents;
}

function widgetMeta(widget: SkincareWidget) {
  return {
    "openai/outputTemplate": widget.templateUri,
    "openai/toolInvocation/invoking": widget.invoking,
    "openai/toolInvocation/invoked": widget.invoked,
    "openai/widgetAccessible": true,
    "openai/resultCanProduceWidget": true,
  } as const;
}

const widgets: SkincareWidget[] = [
  {
    id: "show-skincare-products",
    title: "Show Skincare Products List",
    templateUri: "ui://widget/skincare-products-list.html",
    invoking: "Preparing your skincare recommendations",
    invoked: "Here are your skincare products",
    html: readWidgetHtml("skincare-products-list"),
    responseText: "Displaying skincare products list!",
  },
];

const widgetsById = new Map<string, SkincareWidget>();
const widgetsByUri = new Map<string, SkincareWidget>();

widgets.forEach((widget) => {
  widgetsById.set(widget.id, widget);
  widgetsByUri.set(widget.templateUri, widget);
});

// Zod schema for product validation
const productSchema = z.object({
  id: z.union([z.string(), z.number()]).optional(),
  name: z.string(),
  brand: z.string().optional(),
  image: z.string().url().optional(),
  thumbnail: z.string().url().optional(),
  price: z.number().optional(),
  originalPrice: z.number().optional(),
  rating: z.number().min(0).max(5).optional(),
  category: z.string().optional(),
});

const toolInputSchema = {
  type: "object",
  properties: {
    title: {
      type: "string",
      description: "Title for the skincare products list",
    },
    description: {
      type: "string",
      description: "Description of the skincare products list",
    },
    products: {
      type: "array",
      description: "Array of skincare product objects",
      items: {
        type: "object",
        properties: {
          id: {
            type: ["string", "number"],
            description: "Unique identifier for the product",
          },
          name: {
            type: "string",
            description: "Product name",
          },
          brand: {
            type: "string",
            description: "Brand name",
          },
          image: {
            type: "string",
            description: "Product image URL",
          },
          price: {
            type: "number",
            description: "Current price",
          },
          originalPrice: {
            type: "number",
            description: "Original price (for showing discounts)",
          },
          rating: {
            type: "number",
            description: "Product rating (0-5)",
          },
          category: {
            type: "string",
            description: "Product category (e.g., Serum, Moisturizer)",
          },
        },
        required: ["name"],
      },
    },
  },
  required: ["title", "products"],
  additionalProperties: false,
} as const;

const toolInputParser = z.object({
  title: z.string(),
  description: z.string().optional(),
  products: z.array(productSchema),
});

const tools: Tool[] = widgets.map((widget) => ({
  name: widget.id,
  description: widget.title,
  inputSchema: toolInputSchema,
  title: widget.title,
  _meta: widgetMeta(widget),
  // To disable the approval prompt for the widgets
  annotations: {
    destructiveHint: false,
    openWorldHint: false,
    readOnlyHint: true,
  },
}));

const resources: Resource[] = widgets.map((widget) => ({
  uri: widget.templateUri,
  name: widget.title,
  description: `${widget.title} widget markup`,
  mimeType: "text/html+skybridge",
  _meta: widgetMeta(widget),
}));

const resourceTemplates: ResourceTemplate[] = widgets.map((widget) => ({
  uriTemplate: widget.templateUri,
  name: widget.title,
  description: `${widget.title} widget markup`,
  mimeType: "text/html+skybridge",
  _meta: widgetMeta(widget),
}));

function createSkincareProductsServer(): Server {
  const server = new Server(
    {
      name: "skincare-products-node",
      version: "0.1.0",
    },
    {
      capabilities: {
        resources: {},
        tools: {},
      },
    }
  );

  server.setRequestHandler(
    ListResourcesRequestSchema,
    async (_request: ListResourcesRequest) => ({
      resources,
    })
  );

  server.setRequestHandler(
    ReadResourceRequestSchema,
    async (request: ReadResourceRequest) => {
      console.log("📄 Resource requested:", request.params.uri);

      const widget = widgetsByUri.get(request.params.uri);

      if (!widget) {
        console.error("❌ Resource not found:", request.params.uri);
        throw new Error(`Unknown resource: ${request.params.uri}`);
      }

      console.log("✅ Serving widget HTML, length:", widget.html.length);

      return {
        contents: [
          {
            uri: widget.templateUri,
            mimeType: "text/html+skybridge",
            text: widget.html,
            _meta: widgetMeta(widget),
          },
        ],
      };
    }
  );

  server.setRequestHandler(
    ListResourceTemplatesRequestSchema,
    async (_request: ListResourceTemplatesRequest) => ({
      resourceTemplates,
    })
  );

  server.setRequestHandler(
    ListToolsRequestSchema,
    async (_request: ListToolsRequest) => ({
      tools,
    })
  );

  server.setRequestHandler(
    CallToolRequestSchema,
    async (request: CallToolRequest) => {
      console.log("🔧 Tool called:", request.params.name);
      console.log(
        "📦 Arguments:",
        JSON.stringify(request.params.arguments, null, 2)
      );

      const widget = widgetsById.get(request.params.name);

      if (!widget) {
        throw new Error(`Unknown tool: ${request.params.name}`);
      }

      const args = toolInputParser.parse(request.params.arguments ?? {});

      // Build response text with product summary
      const productCount = args.products.length;
      const responseText = `${
        widget.responseText
      } Found ${productCount} product${
        productCount !== 1 ? "s" : ""
      }: ${args.products
        .slice(0, 3)
        .map((p) => p.name)
        .join(", ")}${productCount > 3 ? "..." : ""}`;

      console.log("✅ Returning response with widget HTML");

      return {
        content: [
          {
            type: "text",
            text: responseText,
          },
          {
            type: "resource",
            resource: {
              uri: widget.templateUri,
              mimeType: "text/html+skybridge",
              text: widget.html,
            },
          },
        ],
        structuredContent: {
          title: args.title,
          description: args.description,
          products: args.products,
        },
        _meta: widgetMeta(widget),
      };
    }
  );

  return server;
}

type SessionRecord = {
  server: Server;
  transport: SSEServerTransport;
};

const sessions = new Map<string, SessionRecord>();

const ssePath = "/mcp";
const postPath = "/mcp/messages";

async function handleSseRequest(res: ServerResponse) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  const server = createSkincareProductsServer();
  const transport = new SSEServerTransport(postPath, res);
  const sessionId = transport.sessionId;

  sessions.set(sessionId, { server, transport });

  transport.onclose = async () => {
    sessions.delete(sessionId);
    await server.close();
  };

  transport.onerror = (error: unknown) => {
    console.error("SSE transport error", error);
  };

  try {
    await server.connect(transport);
  } catch (error) {
    sessions.delete(sessionId);
    console.error("Failed to start SSE session", error);
    if (!res.headersSent) {
      res.writeHead(500).end("Failed to establish SSE connection");
    }
  }
}

async function handlePostMessage(
  req: IncomingMessage,
  res: ServerResponse,
  url: URL
) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Headers", "content-type");
  const sessionId = url.searchParams.get("sessionId");

  if (!sessionId) {
    res.writeHead(400).end("Missing sessionId query parameter");
    return;
  }

  const session = sessions.get(sessionId);

  if (!session) {
    res.writeHead(404).end("Unknown session");
    return;
  }

  try {
    await session.transport.handlePostMessage(req, res);
  } catch (error) {
    console.error("Failed to process message", error);
    if (!res.headersSent) {
      res.writeHead(500).end("Failed to process message");
    }
  }
}

const portEnv = Number(process.env.PORT ?? 8001);
const port = Number.isFinite(portEnv) ? portEnv : 8001;

const httpServer = createServer(
  async (req: IncomingMessage, res: ServerResponse) => {
    if (!req.url) {
      res.writeHead(400).end("Missing URL");
      return;
    }

    const url = new URL(req.url, `http://${req.headers.host ?? "localhost"}`);

    if (
      req.method === "OPTIONS" &&
      (url.pathname === ssePath || url.pathname === postPath)
    ) {
      res.writeHead(204, {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
        "Access-Control-Allow-Headers": "content-type",
      });
      res.end();
      return;
    }

    if (req.method === "GET" && url.pathname === ssePath) {
      await handleSseRequest(res);
      return;
    }

    if (req.method === "POST" && url.pathname === postPath) {
      await handlePostMessage(req, res, url);
      return;
    }

    // Serve static files from assets directory
    if (req.method === "GET") {
      let filePath = url.pathname.slice(1); // Remove leading slash

      // Default to index
      if (filePath === "" || filePath === "/") {
        filePath = "skincare-products-list.html";
      }

      if (serveStaticFile(filePath, res, req)) {
        return;
      }
    }

    res.writeHead(404).end("Not Found");
  }
);

httpServer.on("clientError", (err: Error, socket) => {
  console.error("HTTP client error", err);
  socket.end("HTTP/1.1 400 Bad Request\r\n\r\n");
});

httpServer.listen(port, () => {
  console.log(
    `\n🚀 Skincare Products Server running on http://localhost:${port}\n`
  );

  console.log(`📡 MCP Endpoints:`);
  console.log(`   http://localhost:${port}${ssePath}`);
  console.log(`   http://localhost:${port}${postPath}?sessionId=...\n`);

  console.log(`🌐 Widget Files:`);
  console.log(`   http://localhost:${port}/`);
  console.log(`   http://localhost:${port}/skincare-products-list-2d2b.html`);
  console.log(`   http://localhost:${port}/skincare-products-list-2d2b.css`);
  console.log(`   http://localhost:${port}/skincare-products-list-2d2b.js\n`);

  console.log(`💡 Expose with ngrok: ngrok http ${port}\n`);
});
