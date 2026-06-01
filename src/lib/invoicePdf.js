import logoUrl from '../assets/logo-icon-transparent.png'

function resolveIntlLocale(language) {
  return language === 'en' ? 'en-GB' : 'fr-FR'
}

function formatPrice(value, intlLocale) {
  const numeric = Number(value)
  if (!Number.isFinite(numeric)) return '-'
  return new Intl.NumberFormat(intlLocale, {
    style: 'currency',
    currency: 'EUR',
    minimumFractionDigits: 2,
  }).format(numeric)
}

function formatDate(iso, intlLocale) {
  if (!iso) return '-'
  try {
    return new Date(iso).toLocaleDateString(intlLocale, {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    })
  } catch {
    return iso
  }
}

function formatAddressLines(address) {
  if (!address) return []
  const lines = []
  const name = [address.firstname, address.lastname].filter(Boolean).join(' ')
  if (name) lines.push(name)
  if (address.adresse1) lines.push(address.adresse1)
  if (address.adresse2) lines.push(address.adresse2)
  const cityLine = [address.zipCode, address.city].filter(Boolean).join(' ')
  if (cityLine) lines.push(cityLine)
  if (address.region) lines.push(address.region)
  if (address.country) lines.push(address.country)
  if (address.mobilephone) lines.push(address.mobilephone)
  return lines
}

async function loadImageDataUrl(url) {
  try {
    const response = await fetch(url)
    if (!response.ok) return null
    const blob = await response.blob()
    return await new Promise((resolve) => {
      const reader = new FileReader()
      reader.onload = () => resolve(reader.result)
      reader.onerror = () => resolve(null)
      reader.readAsDataURL(blob)
    })
  } catch {
    return null
  }
}

export async function downloadInvoicePdf(order, options = {}) {
  const { language = 'fr', strings } = options
  const intlLocale = resolveIntlLocale(language)
  const labels = {
    invoice: 'Facture',
    invoiceNumber: 'Numero',
    invoiceDate: 'Date',
    status: 'Statut',
    paidAt: 'Payee le',
    paymentRef: 'Ref. paiement',
    billTo: 'Facture a',
    issuer: 'Emetteur',
    item: 'Article',
    quantity: 'Qte',
    duration: 'Duree',
    durationUnit: 'mois',
    unitPrice: 'PU HT',
    lineTotal: 'Total HT',
    subtotal: 'Sous-total HT',
    vatLine: 'TVA incluse',
    total: 'Total TTC',
    footer:
      'CYNA - SAS au capital de 10 000 EUR - RCS Paris 000 000 000 - TVA FR00 000000000\nhello@cyna.fr - 28 rue de Rivoli, 75004 Paris',
    company: 'CYNA',
    ...(strings ?? {}),
  }

  const [{ default: jsPDF }, autoTableModule, logoDataUrl] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
    loadImageDataUrl(logoUrl),
  ])
  const autoTable = autoTableModule.default ?? autoTableModule.autoTable ?? autoTableModule
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const pageWidth = doc.internal.pageSize.getWidth()
  const marginX = 16

  const orderRef = order.reference ?? `#${order.id}`
  const issuedAt = formatDate(order.createdAt, intlLocale)
  const paidAt = order.paidAt ? formatDate(order.paidAt, intlLocale) : null

  doc.setFillColor(7, 11, 31)
  doc.roundedRect(marginX, 14, pageWidth - marginX * 2, 42, 4, 4, 'F')

  if (logoDataUrl) {
    doc.addImage(logoDataUrl, 'PNG', marginX + 6, 22, 12, 12)
  }

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(24)
  doc.setTextColor(255, 255, 255)
  doc.text(labels.company, marginX + (logoDataUrl ? 22 : 6), 30)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(9)
  doc.setTextColor(169, 180, 204)
  doc.text('Solutions cyber lisibles pour entreprises', marginX + 6, 42)

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  doc.setTextColor(56, 199, 244)
  doc.text(labels.invoice.toUpperCase(), pageWidth - marginX - 6, 24, { align: 'right' })

  doc.setFont('helvetica', 'normal')
  doc.setTextColor(216, 226, 245)
  const headerLines = [
    `${labels.invoiceNumber} : ${orderRef}`,
    `${labels.invoiceDate} : ${issuedAt}`,
    `${labels.status} : ${order.status ?? '-'}`,
  ]
  if (paidAt) headerLines.push(`${labels.paidAt} : ${paidAt}`)
  if (order.stripePaymentIntentId) {
    headerLines.push(`${labels.paymentRef} : ${order.stripePaymentIntentId}`)
  }
  doc.text(headerLines, pageWidth - marginX - 6, 31, { align: 'right' })

  const blockY = 72
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(10)
  doc.setTextColor(49, 185, 231)
  doc.text(labels.billTo.toUpperCase(), marginX, blockY)
  doc.text(labels.issuer.toUpperCase(), pageWidth / 2 + 4, blockY)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  doc.setTextColor(16, 24, 40)
  const billingLines = formatAddressLines(order.billingAddress)
  const fallbackName = order.user
    ? [order.user.firstname, order.user.lastname].filter(Boolean).join(' ')
    : ''
  const billingFallback = []
  if (fallbackName) billingFallback.push(fallbackName)
  if (order.user?.email) billingFallback.push(order.user.email)
  doc.text(
    billingLines.length > 0 ? billingLines : billingFallback.length > 0 ? billingFallback : ['-'],
    marginX,
    blockY + 6
  )

  doc.text(
    [labels.company, '28 rue de Rivoli', '75004 Paris', 'France', 'hello@cyna.fr'],
    pageWidth / 2 + 4,
    blockY + 6
  )

  const tableStartY = blockY + 6 + Math.max(billingLines.length, 5) * 5 + 8
  const items = Array.isArray(order.items) ? order.items : []
  const rows = items.map((item) => {
    const name = item.productNameSnapshot ?? item.saasService?.name ?? '-'
    const unit = Number(item.unitPriceSnapshot ?? item.saasService?.price ?? 0)
    const months = Number(item.durationMonths ?? 1)
    const quantity = Number(item.quantity ?? 1)
    const lineTotal = unit * quantity * months
    return [
      name,
      String(quantity),
      `${months} ${labels.durationUnit}`,
      formatPrice(unit, intlLocale),
      formatPrice(lineTotal, intlLocale),
    ]
  })

  autoTable(doc, {
    startY: tableStartY,
    head: [[labels.item, labels.quantity, labels.duration, labels.unitPrice, labels.lineTotal]],
    body: rows,
    theme: 'striped',
    styles: { font: 'helvetica', fontSize: 10, cellPadding: 3.2, textColor: [16, 24, 40] },
    headStyles: {
      fillColor: [7, 11, 31],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      lineWidth: 0,
    },
    alternateRowStyles: { fillColor: [248, 251, 255] },
    bodyStyles: { lineWidth: 0.1, lineColor: [217, 226, 241] },
    columnStyles: {
      1: { halign: 'right', cellWidth: 18 },
      2: { halign: 'right', cellWidth: 24 },
      3: { halign: 'right', cellWidth: 28 },
      4: { halign: 'right', cellWidth: 32, fontStyle: 'bold' },
    },
    margin: { left: marginX, right: marginX },
  })

  const afterTableY = doc.lastAutoTable?.finalY ?? tableStartY + 20
  const totalsX = pageWidth - marginX
  let totalsY = afterTableY + 10

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(10)
  doc.setTextColor(71, 85, 105)
  doc.text(`${labels.subtotal} :`, totalsX - 50, totalsY, { align: 'right' })
  doc.text(formatPrice(order.totalPrice, intlLocale), totalsX, totalsY, { align: 'right' })

  totalsY += 6
  doc.text(`${labels.vatLine}`, totalsX - 50, totalsY, { align: 'right' })

  totalsY += 9
  doc.setDrawColor(7, 11, 31)
  doc.setLineWidth(0.4)
  doc.line(totalsX - 70, totalsY - 4, totalsX, totalsY - 4)

  doc.setFont('helvetica', 'bold')
  doc.setFontSize(12)
  doc.setTextColor(7, 11, 31)
  doc.text(`${labels.total}`, totalsX - 50, totalsY + 2, { align: 'right' })
  doc.text(formatPrice(order.totalPrice, intlLocale), totalsX, totalsY + 2, { align: 'right' })

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(8)
  doc.setTextColor(100, 116, 139)
  const pageHeight = doc.internal.pageSize.getHeight()
  doc.setDrawColor(217, 226, 241)
  doc.line(marginX, pageHeight - 20, pageWidth - marginX, pageHeight - 20)
  doc.text(labels.footer, marginX, pageHeight - 14)

  doc.save(`facture-${orderRef.replace(/[^A-Za-z0-9-_]/g, '')}.pdf`)
}
