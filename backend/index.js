import app from "./app.js"
import { startReminderEmails } from "./utils/reminders.js"

const port = Number(process.env.PORT) || 3000
app.listen(port, (err) => {
    // Express 5 passes a listen failure (port already in use, no permission) to this callback
    if (err) {
        console.error(
            err.code === "EADDRINUSE"
                ? `Port ${port} is already in use. Another copy of the backend is probably running. Stop it first, or set PORT in .env.`
                : `The server could not start: ${err.message}`
        )
        process.exit(1)
    }
    console.log(`server is running on ${port}`)
    startReminderEmails()
})
