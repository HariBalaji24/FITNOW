import { ALLOWED_ORIGINS } from "./config.js"
import express from "express"
import helmet from "helmet"
import cors from "cors"
import { generalLimiter } from "./middleware/limits.js"
import router from "./routes/userroutes.js"

/* The whole HTTP app, without starting a server, so tests can run it too. index.js listens. */
const app = express()

app.set("trust proxy", 1) // behind a host proxy, so rate limits see the real client IP
app.disable("x-powered-by")
app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } })) // the frontend is on another origin
app.use(cors({
    origin: ALLOWED_ORIGINS,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"],
    maxAge: 600, // browsers may cache the preflight for ten minutes
}))

// Everything here is one person's private data: never let a browser or a shared proxy keep a copy.
app.use((req, res, next) => {
    res.set("Cache-Control", "no-store")
    next()
})

// Small bodies everywhere. Only progress photos (base64) need the big limit.
const small = express.json({ limit: "100kb" })
const photos = express.json({ limit: "3mb" })
app.use((req, res, next) => (req.path.startsWith("/photos/") ? photos : small)(req, res, next))
// Express 5 leaves req.body undefined when nothing is sent; controllers expect an object
app.use((req, res, next) => {
    if (req.body === undefined) req.body = {}
    next()
})

app.get("/health", (req, res) => res.json({ ok: true }))
app.use(generalLimiter)
app.use("/", router)

// Unknown routes get JSON, not Express's HTML page
app.use((req, res) => res.status(404).json({ message: "Not found" }))

// Bad JSON or an oversized upload gets a JSON answer the app can show, not an HTML error page
app.use((err, req, res, next) => {
    if (res.headersSent) return next(err)
    const status = err.status || err.statusCode || 500
    if (status >= 500) console.error(err)
    res.status(status).json({ message: status === 413 ? "That upload is too large" : status < 500 ? "Bad request" : "Something went wrong" })
})

export default app
