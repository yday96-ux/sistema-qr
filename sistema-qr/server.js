const express = require("express");
const mongoose = require("mongoose");
const QRCode = require("qrcode");
const PDFDocument = require("pdfkit");
const fs = require("fs");
const { v4: uuidv4 } = require("uuid");

const app = express();
app.use(express.json());
app.use(express.static("public"));

mongoose.connect(process.env.MONGO_URI);

// Modelo
const Registro = mongoose.model("Registro", {
  nombre: String,
  monto: Number,
  fecha: String,
  uid: String,
  pdf: String
});

// Crear registro
app.post("/crear", async (req, res) => {
  const uid = uuidv4();

  const url = `${process.env.BASE_URL}/r/${uid}`;

  const qrBase64 = await QRCode.toDataURL(url);

  const pdfPath = `public/recibo_${uid}.pdf`;

  const doc = new PDFDocument({ margin: 50 });
  doc.pipe(fs.createWriteStream(pdfPath));

  doc.fontSize(18).text("RECIBO DE PAGO", { align: "center" });

  doc.moveDown();
  doc.text(`Folio: ${uid}`);
  doc.text(`Nombre: ${req.body.nombre}`);
  doc.text(`Monto: $${req.body.monto}`);
  doc.text(`Fecha: ${req.body.fecha}`);

  const qrImage = qrBase64.replace(/^data:image\/png;base64,/, "");
  const qrBuffer = Buffer.from(qrImage, "base64");

  doc.moveDown();
  doc.image(qrBuffer, { fit: [150, 150], align: "center" });

  doc.end();

  const nuevo = new Registro({
    ...req.body,
    uid,
    pdf: `/recibo_${uid}.pdf`
  });

  await nuevo.save();

  res.json({ qr: qrBase64, pdf: nuevo.pdf, url });
});

// Página QR
app.get("/r/:uid", async (req, res) => {
  const data = await Registro.findOne({ uid: req.params.uid });

  if (!data) return res.send("No encontrado");

  res.send(`
    <h1>Recibo</h1>
    <p>Nombre: ${data.nombre}</p>
    <p>Monto: $${data.monto}</p>
    <p>Fecha: ${data.fecha}</p>
    <a href="${data.pdf}" target="_blank">Descargar PDF</a>
  `);
});

app.listen(3000);