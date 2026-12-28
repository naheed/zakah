/*
 * Copyright (C) 2026 ZakatFlow
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU Affero General Public License as published
 * by the Free Software Foundation, either version 3 of the License, or
 * (at your option) any later version.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU Affero General Public License for more details.
 *
 * You should have received a copy of the GNU Affero General Public License
 * along with this program.  If not, see <https://www.gnu.org/licenses/>.
 */

import { Document, Font, Image, Page, StyleSheet, Text, View, pdf } from "@react-pdf/renderer";
import { saveAs } from "file-saver";
import { type ZakatReport, formatCurrency, formatHijri, getMethodologyDisplayName, toDay } from "@zakatflow/core";
import notoNaskhArabic from "@/assets/pdf-fonts/NotoNaskhArabic-Regular.ttf?url";
import workSansRegular from "@/assets/pdf-fonts/WorkSans-Regular.ttf?url";
import workSansSemiBold from "@/assets/pdf-fonts/WorkSans-SemiBold.ttf?url";
import logo from "@/assets/zakatflow-logo.png";
import type { MetalPricesForExport } from "@/lib/csvExport";
import { getSubtotalNote } from "@/lib/region";
import { getDebtConditions, getDebtRows, getGiveAway, getNothingDueText, getPricesText, getReportRows, getWealthReason, getZakatFormula } from "@/lib/reportRows";

Font.register({
    family: "Work Sans",
    fonts: [
        { src: workSansRegular, fontWeight: 400 },
        { src: workSansSemiBold, fontWeight: 600 },
    ],
});
Font.register({ family: "Noto Naskh Arabic", src: notoNaskhArabic });
// Words are not split at the end of a line
Font.registerHyphenationCallback((word) => [word]);

const INK = "#1C1917";
const MUTED = "#57534E";
const LINE = "#D6D3D1";

// A phone shows an A4 page at about two thirds of its size, so the text is larger than on other paper
const styles = StyleSheet.create({
    page: { padding: 40, paddingBottom: 64, fontFamily: "Work Sans", fontSize: 13.5, lineHeight: 1.4, color: INK },
    bismillah: { fontFamily: "Noto Naskh Arabic", fontSize: 14, textAlign: "center", marginBottom: 24 },
    header: { flexDirection: "row", justifyContent: "space-between", marginBottom: 24 },
    logo: { width: 112, height: 30, objectFit: "contain", objectPosition: "right top" },
    title: { fontSize: 17, fontWeight: 600, marginBottom: 2 },
    amount: { fontSize: 40, fontWeight: 600, lineHeight: 1.2 },
    heading: { fontSize: 17, fontWeight: 600, marginTop: 24, marginBottom: 4 },
    muted: { color: MUTED },
    row: { flexDirection: "row", justifyContent: "space-between", gap: 16, paddingVertical: 6, borderBottomWidth: 0.5, borderBottomColor: LINE },
    rowText: { flex: 1 },
    reason: { fontSize: 12, color: MUTED },
    group: { fontWeight: 600, marginTop: 4 },
    subtotal: { flexDirection: "row", justifyContent: "space-between", paddingTop: 6, fontWeight: 600 },
    total: { flexDirection: "row", justifyContent: "space-between", paddingTop: 8, borderTopWidth: 1, borderTopColor: INK, marginTop: -0.5, fontWeight: 600 },
    closing: { marginTop: 32, textAlign: "center", fontFamily: "Noto Naskh Arabic", fontSize: 12 },
    footer: { position: "absolute", top: 794, left: 40, right: 40, flexDirection: "row", justifyContent: "space-between", fontSize: 11, color: MUTED },
});

function Row({ label, reason, amount }: { label: string; reason: string; amount: string }) {
    return (
        <View style={styles.row} wrap={false}>
            <View style={styles.rowText}>
                <Text>{label}</Text>
                <Text style={styles.reason}>{reason}</Text>
            </View>
            <Text>{amount}</Text>
        </View>
    );
}

function Total({ label, amount }: { label: string; amount: string }) {
    return (
        <View style={styles.subtotal} wrap={false}>
            <Text>{label}</Text>
            <Text>{amount}</Text>
        </View>
    );
}

interface ZakatPDFDocumentProps {
    report: ZakatReport;
    metalPrices: MetalPricesForExport;
    userName?: string;
    date?: Date;
}

/** The result page on paper: the amount, how it was worked out, and what to give away. */
export function ZakatPDFDocumentV2({ report, metalPrices, userName, date = new Date() }: ZakatPDFDocumentProps) {
    const { input: data, output: result } = report;
    const format = (amount: number) => formatCurrency(amount, data.currency, 0);
    const subtotalNote = getSubtotalNote(result, data, format);
    const giveAway = getGiveAway(result, format);
    const conditions = getDebtConditions(data);
    const debts = getDebtRows(data, format);
    const wealthReason = getWealthReason(result, format);

    return (
        <Document title="Zakat report" author="ZakatFlow">
            <Page size="A4" style={styles.page}>
                <View style={styles.footer} fixed>
                    <Text>Made with zakatflow.org</Text>
                    <Text render={({ pageNumber, totalPages }) => `Page ${pageNumber} of ${totalPages}`} />
                </View>
                <Text style={styles.bismillah}>بسم الله الرحمن الرحيم</Text>
                <View style={styles.header}>
                    <View>
                        <Text style={styles.title}>Zakat report {date.getFullYear()}</Text>
                        {userName && <Text style={styles.muted}>For {userName}</Text>}
                        <Text style={styles.muted}>{date.toLocaleDateString("en-US", { dateStyle: "long" })}, {formatHijri(date)}</Text>
                    </View>
                    <Image src={logo} style={styles.logo} />
                </View>

                <Text style={styles.title}>Zakat due</Text>
                <Text style={styles.amount}>{format(result.zakatDue)}</Text>
                <Text style={styles.muted}>
                    {result.isAboveNisab
                        ? `${getZakatFormula(data, result, format)}. `
                        : `${getNothingDueText(result, format)} `}
                    Method: {getMethodologyDisplayName(data.madhab)}.
                </Text>
                {subtotalNote && <Text style={{ marginTop: 8, fontWeight: 600 }}>{subtotalNote}</Text>}

                <Text style={styles.heading} minPresenceAhead={60}>How it was worked out</Text>
                <Text style={styles.group} minPresenceAhead={40}>What counts</Text>
                {getReportRows(data, result, format).map((row, i) => (
                    <Row key={i} label={row.label} reason={row.reason} amount={format(row.counted)} />
                ))}
                {debts.length > 0 && <Total label="Total that counts" amount={format(result.totalAssets)} />}
                {debts.length > 0 && <Text style={[styles.group, { marginTop: 16 }]} minPresenceAhead={40}>What is taken off</Text>}
                {debts.map(row => <Row key={row.label} label={row.label} reason={row.reason} amount={format(row.deduction)} />)}
                {debts.length > 0 && <Total label="Total taken off" amount={format(result.totalLiabilities)} />}
                <View style={[styles.total, { marginTop: 16 }]} wrap={false}>
                    <View style={styles.rowText}>
                        <Text>Zakatable wealth</Text>
                        {wealthReason && <Text style={[styles.reason, { fontWeight: 400 }]}>{wealthReason}</Text>}
                    </View>
                    <Text>{format(result.netZakatableWealth)}</Text>
                </View>
                <Text style={[styles.reason, { marginTop: 8 }]}>{getPricesText(data, result, metalPrices)}</Text>

                {conditions.length > 0 && (
                    <View wrap={false}>
                        <Text style={styles.heading}>What your method says about debts</Text>
                        {conditions.map(text => <Text key={text} style={styles.muted}>{text}</Text>)}
                    </View>
                )}

                {giveAway && (
                    <View wrap={false}>
                        <Text style={styles.heading}>{giveAway.title}</Text>
                        <Text style={styles.muted}>{giveAway.text}</Text>
                    </View>
                )}

                <Text style={styles.closing}>تقبل الله منا ومنكم صالح الأعمال</Text>
            </Page>
        </Document>
    );
}

export async function generateZakatPDFV2(report: ZakatReport, metalPrices: MetalPricesForExport, userName?: string) {
    const blob = await pdf(<ZakatPDFDocumentV2 report={report} metalPrices={metalPrices} userName={userName} />).toBlob();
    saveAs(blob, `ZakatReport-${toDay()}.pdf`);
}
