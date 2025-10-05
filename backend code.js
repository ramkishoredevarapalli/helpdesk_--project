const express = require("express")
const bodyParser = require("body-parser")

const app = express()
app.use(bodyParser.json())
app.use(express.static("public"))

let tickets = []
let comments = []
let ticketId = 1

app.post("/api/tickets", (req, res) => {
  const { title, description, sla_minutes = 60, role = "user" } = req.body
  const ticket = {
    id: ticketId++,
    title,
    description,
    status: "open",
    created_at: Date.now(),
    sla_minutes,
    role,
    version: 1,
    history: [`Ticket created by ${role}`]
  }
  tickets.push(ticket)
  res.json(ticket)
})

app.get("/api/tickets", (req, res) => {
  let { search = "", limit = 10, offset = 0 } = req.query
  limit = parseInt(limit)
  offset = parseInt(offset)
  const now = Date.now()

  let result = tickets.map(t => ({
    ...t,
    breached: now > t.created_at + t.sla_minutes * 60000 && t.status !== "closed"
  }))

  if (search) {
    const s = search.toLowerCase()
    result = result.filter(t =>
      t.title.toLowerCase().includes(s) ||
      t.description.toLowerCase().includes(s) ||
      comments.some(c => c.tid === t.id && c.text.toLowerCase().includes(s))
    )
  }

  const list = result.slice(offset, offset + limit)
  res.json({ total: result.length, tickets: list })
})

app.get("/api/tickets/:id", (req, res) => {
  const t = tickets.find(x => x.id == req.params.id)
  if (!t) return res.status(404).json({ error: "Ticket not found" })

  const tComments = comments.filter(c => c.tid === t.id)
  const now = Date.now()
  res.json({
    ...t,
    breached: now > t.created_at + t.sla_minutes * 60000 && t.status !== "closed",
    comments: tComments
  })
})

app.post("/api/tickets/:id/comments", (req, res) => {
  const id = +req.params.id
  const t = tickets.find(x => x.id === id)
  if (!t) return res.status(404).json({ error: "Ticket not found" })

  const { text, role = "user" } = req.body
  const c = { tid: id, text, created_at: Date.now(), role }
  comments.push(c)
  t.history.push(`Comment added by ${role}: ${text}`)
  res.json(c)
})

app.patch("/api/tickets/:id", (req, res) => {
  const t = tickets.find(x => x.id == req.params.id)
  if (!t) return res.status(404).json({ error: "Ticket not found" })

  const { status, version, role = "user" } = req.body
  if (version != t.version) return res.status(409).json({ error: "Version mismatch" })

  if (status) t.status = status
  t.version++
  t.history.push(`Status updated to ${status} by ${role}`)
  res.json(t)
})

app.listen(4000, () => {
  console.log("Server running on http://localhost:4000")
})