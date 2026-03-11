"use client";

import { format } from "date-fns";
import {
	ChevronDown,
	ChevronUp,
	CreditCard,
	Download,
	Eye,
	FileText,
	Link2,
	Loader2,
	Mail,
	Receipt,
	Send,
	Tag,
	Trash2,
	Upload,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import { validateFile } from "@/lib/fileValidation";
import { GST_RATE } from "@/lib/gst";
import { logger } from "@/lib/logger";

interface ProjectInvoice {
	id: string;
	description: string;
	amount: number;
	invoice_date: string;
	uploader_name?: string;
	job_title?: string;
	file_url: string;
	file_name: string;
}

interface ClientInvoiceItem {
	id: string;
	project_invoice_id: string;
	amount: number;
	margin_percent: number;
	margin_amount: number;
	total: number;
	description: string | null;
	gst_amount?: number;
}

interface ClientInvoice {
	id: string;
	invoice_number: string;
	invoice_date: string;
	due_date: string | null;
	client_name: string | null;
	client_email: string | null;
	subtotal: number;
	margin_percent: number;
	margin_amount: number;
	total: number;
	notes: string | null;
	created_at: string;
	file_url?: string | null;
	file_name?: string | null;
	share_token?: string | null;
	bundled_pdf_url?: string | null;
	bundled_pdf_name?: string | null;
	gst_included?: boolean;
	gst_amount?: number;
	items?: ClientInvoiceItem[];
	payment_bsb?: string | null;
	payment_account_number?: string | null;
	payment_account_name?: string | null;
	payment_instructions?: string | null;
	builder_abn?: string | null;
	company_logo_url?: string | null;
}

interface PendingInvoiceWithMargin extends ProjectInvoice {
	marginPercent: string;
	selected: boolean;
}

interface ClientInvoicesTabProps {
	projectId: string;
	projectName: string;
}

export default function ClientInvoicesTab({
	projectId,
	projectName,
}: ClientInvoicesTabProps) {
	const { profile } = useAuth();
	const [clientInvoices, setClientInvoices] = useState<ClientInvoice[]>([]);
	const [pendingInvoices, setPendingInvoices] = useState<
		PendingInvoiceWithMargin[]
	>([]);
	const [loading, setLoading] = useState(true);
	const [viewDialogOpen, setViewDialogOpen] = useState(false);
	const [selectedInvoice, setSelectedInvoice] = useState<ClientInvoice | null>(
		null,
	);
	const [creating, setCreating] = useState(false);
	const [sendingEmail, setSendingEmail] = useState(false);
	const [showPastInvoices, setShowPastInvoices] = useState(false);
	const [showReceiptItems, setShowReceiptItems] = useState(false);

	// Receipt cost items state
	interface ReceiptCostItem {
		id: string;
		category: string;
		description: string;
		cost: number;
		margin_percent: number;
		margin_amount: number;
		total: number;
		receipt_name: string | null;
		receipt_url: string | null;
		selected: boolean;
	}
	const [receiptCostItems, setReceiptCostItems] = useState<ReceiptCostItem[]>(
		[],
	);

	// Form state for generating invoice
	const [invoiceNumber, setInvoiceNumber] = useState("");
	const [invoiceDate, setInvoiceDate] = useState(
		format(new Date(), "yyyy-MM-dd"),
	);
	const [dueDate, setDueDate] = useState("");
	const [clientName, setClientName] = useState("");
	const [clientEmail, setClientEmail] = useState("");
	const [notes, setNotes] = useState("");
	const [selectedFile, setSelectedFile] = useState<File | null>(null);
	const [defaultMargin, setDefaultMargin] = useState("15");
	const [includeGst, setIncludeGst] = useState(false);
	const [isGstRegistered, setIsGstRegistered] = useState(false);
	const [marginOnExGst, setMarginOnExGst] = useState(true); // true = margin on ex-GST amount

	// Payment details (from profile, overridable per invoice)
	const [paymentBsb, setPaymentBsb] = useState("");
	const [paymentAccountNumber, setPaymentAccountNumber] = useState("");
	const [paymentAccountName, setPaymentAccountName] = useState("");
	const [paymentInstructions, setPaymentInstructions] = useState("");
	const [builderAbn, setBuilderAbn] = useState("");
	const [builderLogoUrl, setBuilderLogoUrl] = useState("");
	const [builderCompanyName, setBuilderCompanyName] = useState("");
	const [showPaymentDetails, setShowPaymentDetails] = useState(false);

	useEffect(() => {
		fetchData();
		fetchGstStatus();
	}, [projectId]);

	useEffect(() => {
		// Auto-generate invoice number
		setInvoiceNumber(`INV-${Date.now().toString().slice(-6)}`);
	}, []);

	const fetchGstStatus = async () => {
		if (!profile) return;
		try {
			const { data, error } = await supabase
				.from("profiles")
				.select(
					"is_gst_registered, abn, payment_bsb, payment_account_number, payment_account_name, payment_instructions, company_logo_url, company_name",
				)
				.eq("id", profile.id)
				.single();

			if (!error && data) {
				setIsGstRegistered(data.is_gst_registered || false);
				setIncludeGst(data.is_gst_registered || false);
				setBuilderAbn((data as any).abn || "");
				setPaymentBsb((data as any).payment_bsb || "");
				setPaymentAccountNumber((data as any).payment_account_number || "");
				setPaymentAccountName((data as any).payment_account_name || "");
				setPaymentInstructions((data as any).payment_instructions || "");
				setBuilderLogoUrl((data as any).company_logo_url || "");
				setBuilderCompanyName((data as any).company_name || "");
				// Auto-expand if payment details exist
				if ((data as any).payment_bsb || (data as any).payment_account_number) {
					setShowPaymentDetails(true);
				}
			}
		} catch (err) {
			logger.error("Error fetching GST status:", err);
		}
	};

	const fetchData = async () => {
		try {
			// Fetch client invoices
			const { data: clientData, error: clientError } = await supabase
				.from("client_invoices")
				.select("*")
				.eq("project_id", projectId)
				.order("created_at", { ascending: false });

			if (clientError) throw clientError;

			// Fetch sub invoices with job info and file URLs
			const { data: subData, error: subError } = await supabase
				.from("project_invoices")
				.select(`
          id, description, amount, invoice_date, job_id, file_url, file_name,
          uploader:profiles!project_invoices_uploaded_by_fkey(full_name, company_name),
          job:jobs(title)
        `)
				.eq("project_id", projectId)
				.order("invoice_date", { ascending: false });

			if (subError) throw subError;

			// Get all client invoice items to identify linked invoices
			const { data: allItems } = await supabase
				.from("client_invoice_items")
				.select("*")
				.in(
					"client_invoice_id",
					(clientData || []).map((c) => c.id),
				);

			const linkedIds = new Set(
				(allItems || []).map((item) => item.project_invoice_id),
			);

			// Format sub invoices and identify pending ones
			const formattedSubInvoices = (subData || []).map((inv: any) => ({
				id: inv.id,
				description: inv.description,
				amount: inv.amount,
				invoice_date: inv.invoice_date,
				uploader_name:
					inv.uploader?.company_name || inv.uploader?.full_name || "Unknown",
				job_title: inv.job?.title || "General",
				file_url: inv.file_url,
				file_name: inv.file_name,
				marginPercent: "15",
				selected: false,
			}));

			// Only show unlinked invoices as pending
			const pendingOnes = formattedSubInvoices.filter(
				(inv: PendingInvoiceWithMargin) => !linkedIds.has(inv.id),
			);

			// Enhance client invoices with their items
			const enhancedClientInvoices = (clientData || []).map((ci: any) => {
				const items = (allItems || []).filter(
					(item) => item.client_invoice_id === ci.id,
				);
				return { ...ci, items };
			});

			setClientInvoices(enhancedClientInvoices);
			setPendingInvoices(pendingOnes);

			// Fetch uninvoiced receipt cost items
			const { data: receiptItems } = await supabase
				.from("project_receipt_items")
				.select("*")
				.eq("project_id", projectId)
				.eq("invoiced", false)
				.order("created_at", { ascending: false });

			setReceiptCostItems(
				(receiptItems || []).map((item: any) => ({
					...item,
					selected: false,
				})),
			);
		} catch (error) {
			logger.error("Error fetching client invoices:", error);
			toast.error("Failed to load invoices");
		} finally {
			setLoading(false);
		}
	};

	const toggleSelectAll = () => {
		const allSelected = pendingInvoices.every((inv) => inv.selected);
		setPendingInvoices((prev) =>
			prev.map((inv) => ({ ...inv, selected: !allSelected })),
		);
	};

	const toggleSelect = (id: string) => {
		setPendingInvoices((prev) =>
			prev.map((inv) =>
				inv.id === id ? { ...inv, selected: !inv.selected } : inv,
			),
		);
	};

	const updateMargin = (id: string, marginPercent: string) => {
		setPendingInvoices((prev) =>
			prev.map((inv) => (inv.id === id ? { ...inv, marginPercent } : inv)),
		);
	};

	const applyDefaultMarginToAll = () => {
		setPendingInvoices((prev) =>
			prev.map((inv) => ({ ...inv, marginPercent: defaultMargin })),
		);
		toast.success(`Applied ${defaultMargin}% margin to all`);
	};

	const calculateLineTotal = (amount: number, marginPercent: string) => {
		const margin = Number.parseFloat(marginPercent) || 0;
		// If marginOnExGst is true, strip GST from the amount first before calculating margin
		const baseForMargin = marginOnExGst ? amount / (1 + GST_RATE) : amount;
		const marginAmount = baseForMargin * (margin / 100);
		return {
			marginAmount: Math.round(marginAmount * 100) / 100,
			total: Math.round((amount + marginAmount) * 100) / 100,
		};
	};

	const selectedInvoices = useMemo(
		() => pendingInvoices.filter((inv) => inv.selected),
		[pendingInvoices],
	);

	const invoiceTotals = useMemo(() => {
		let subtotal = 0;
		let totalMargin = 0;
		let beforeGstTotal = 0;

		selectedInvoices.forEach((si) => {
			const { marginAmount, total } = calculateLineTotal(
				si.amount,
				si.marginPercent,
			);
			subtotal += si.amount;
			totalMargin += marginAmount;
			beforeGstTotal += total;
		});

		const gstAmount = includeGst ? beforeGstTotal * GST_RATE : 0;
		const grandTotal = beforeGstTotal + gstAmount;

		return { subtotal, totalMargin, beforeGstTotal, gstAmount, grandTotal };
	}, [selectedInvoices, includeGst, marginOnExGst]);

	const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
		const file = e.target.files?.[0];
		if (file) {
			const validation = validateFile(file, "documents");
			if (!validation.valid) {
				toast.error(validation.error || "Invalid file");
				return;
			}
			setSelectedFile(file);
		}
	};

	const generateShareToken = () => {
		return `${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 10)}`;
	};

	const handleGenerateInvoice = async () => {
		if (!profile || selectedInvoices.length === 0) {
			toast.error("Please select at least one invoice");
			return;
		}

		setCreating(true);

		try {
			let fileUrl = null;
			let fileName = null;

			if (selectedFile) {
				const fileExt = selectedFile.name.split(".").pop();
				const filePath = `${projectId}/client/${profile.id}/${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;

				const { data: uploadData, error: uploadError } = await supabase.storage
					.from("project-invoices")
					.upload(filePath, selectedFile);

				if (uploadError) throw uploadError;

				const { data: urlData } = await supabase.storage
					.from("project-invoices")
					.createSignedUrl(uploadData.path, 60 * 60 * 24 * 365);

				fileUrl = urlData?.signedUrl || uploadData.path;
				fileName = selectedFile.name;
			}

			const shareToken = generateShareToken();

			// Create client invoice
			const { data: invoiceData, error: invoiceError } = await supabase
				.from("client_invoices")
				.insert({
					project_id: projectId,
					invoice_number: invoiceNumber || `INV-${Date.now()}`,
					invoice_date: invoiceDate,
					due_date: dueDate || null,
					client_name: clientName || null,
					client_email: clientEmail || null,
					subtotal: invoiceTotals.subtotal,
					margin_percent: 0,
					margin_amount: invoiceTotals.totalMargin,
					total: invoiceTotals.grandTotal,
					gst_included: includeGst,
					gst_amount: invoiceTotals.gstAmount,
					notes: notes || null,
					created_by: profile.id,
					file_url: fileUrl,
					file_name: fileName,
					share_token: shareToken,
					payment_bsb: paymentBsb || null,
					payment_account_number: paymentAccountNumber || null,
					payment_account_name: paymentAccountName || null,
					payment_instructions: paymentInstructions || null,
					builder_abn: builderAbn || null,
					company_logo_url: builderLogoUrl || null,
				} as any)
				.select()
				.single();

			if (invoiceError) throw invoiceError;

			// Create line items with individual margins and source file info
			const itemsToInsert = selectedInvoices.map((si) => {
				const { marginAmount, total } = calculateLineTotal(
					si.amount,
					si.marginPercent,
				);
				const lineGstAmount = includeGst ? total * GST_RATE : 0;
				return {
					client_invoice_id: invoiceData.id,
					project_invoice_id: si.id,
					amount: si.amount,
					margin_percent: Number.parseFloat(si.marginPercent) || 0,
					margin_amount: marginAmount,
					total: total + lineGstAmount,
					gst_amount: lineGstAmount,
					description: si.description,
					source_file_url: si.file_url,
					source_file_name: si.file_name,
				};
			});

			const { error: itemsError } = await supabase
				.from("client_invoice_items")
				.insert(itemsToInsert);

			if (itemsError) throw itemsError;

			// Merge subcontractor invoice PDFs into a bundled document
			const fileUrls = selectedInvoices
				.map((si) => si.file_url)
				.filter(
					(url) => url && url !== "auto-generated" && url.startsWith("http"),
				);
			if (fileUrls.length > 0) {
				try {
					const { error: mergeError } = await supabase.functions.invoke(
						"merge-invoices-pdf",
						{
							body: {
								clientInvoiceId: invoiceData.id,
								projectId,
								invoiceNumber: invoiceNumber || invoiceData.invoice_number,
								fileUrls,
							},
						},
					);

					if (mergeError) {
						logger.error("Error merging PDFs:", mergeError);
						toast.warning(
							"Invoice created, but PDF bundle failed. You can still access individual invoices.",
						);
					}
				} catch (mergeErr) {
					logger.error("Error calling merge function:", mergeErr);
					// Don't fail the whole operation if merge fails
				}
			}

			toast.success("Client invoice created!");

			// Reset form
			setInvoiceNumber(`INV-${Date.now().toString().slice(-6)}`);
			setDueDate("");
			setClientName("");
			setClientEmail("");
			setNotes("");
			setSelectedFile(null);

			fetchData();
		} catch (error) {
			logger.error("Error creating client invoice:", error);
			toast.error("Failed to create invoice");
		} finally {
			setCreating(false);
		}
	};

	const handleDelete = async (invoiceId: string) => {
		if (!confirm("Are you sure you want to delete this client invoice?"))
			return;

		try {
			const { error } = await supabase
				.from("client_invoices")
				.delete()
				.eq("id", invoiceId);

			if (error) throw error;

			toast.success("Invoice deleted");
			fetchData();
		} catch (error) {
			logger.error("Error deleting invoice:", error);
			toast.error("Failed to delete invoice");
		}
	};

	const handleView = (invoice: ClientInvoice) => {
		setSelectedInvoice(invoice);
		setViewDialogOpen(true);
	};

	const copyShareLink = (invoice: ClientInvoice) => {
		if (!invoice.share_token) {
			toast.error("Share link not available");
			return;
		}
		const url = `${window.location.origin}/invoice/${invoice.share_token}`;
		navigator.clipboard.writeText(url);
		toast.success("Share link copied to clipboard");
	};

	const sendEmail = async (invoice: ClientInvoice) => {
		let emailTo = invoice.client_email;

		// Prompt for email if not set
		if (!emailTo) {
			const inputEmail = window.prompt("Enter client email address:");
			if (!inputEmail || !inputEmail.includes("@")) {
				if (inputEmail) toast.error("Please enter a valid email address");
				return;
			}
			emailTo = inputEmail;

			// Optionally save the email to the invoice for future use
			try {
				await supabase
					.from("client_invoices")
					.update({ client_email: emailTo })
					.eq("id", invoice.id);
			} catch (e) {
				// Non-blocking, just log
				logger.error("Failed to save client email:", e);
			}
		}

		setSendingEmail(true);
		try {
			const shareUrl = `${window.location.origin}/invoice/${invoice.share_token}`;

			const { error } = await supabase.functions.invoke("send-client-invoice", {
				body: {
					to: emailTo,
					clientName: invoice.client_name || "Client",
					invoiceNumber: invoice.invoice_number,
					total: invoice.total,
					dueDate: invoice.due_date,
					shareUrl,
					projectName,
					bundledPdfUrl: invoice.bundled_pdf_url,
					bundledPdfName: invoice.bundled_pdf_name,
				},
			});

			if (error) throw error;
			toast.success(`Invoice sent to ${emailTo}`);
			fetchData(); // Refresh to show updated email
		} catch (error) {
			logger.error("Error sending invoice:", error);
			toast.error("Failed to send invoice email");
		} finally {
			setSendingEmail(false);
		}
	};

	const exportCSV = (invoice: ClientInvoice) => {
		const headers = ["Description", "Amount", "Margin %", "Margin $", "Total"];
		const rows = (invoice.items || []).map((item) => [
			item.description || "-",
			`$${Number(item.amount).toFixed(2)}`,
			`${item.margin_percent}%`,
			`$${Number(item.margin_amount).toFixed(2)}`,
			`$${Number(item.total).toFixed(2)}`,
		]);

		rows.push(["", "", "", "", ""]);
		rows.push([
			"Grand Total",
			`$${Number(invoice.subtotal).toFixed(2)}`,
			"",
			`$${Number(invoice.margin_amount).toFixed(2)}`,
			`$${Number(invoice.total).toFixed(2)}`,
		]);

		const csv = [headers, ...rows]
			.map((row) => row.map((cell) => `"${cell}"`).join(","))
			.join("\n");
		const blob = new Blob([csv], { type: "text/csv" });
		const url = URL.createObjectURL(blob);
		const a = document.createElement("a");
		a.href = url;
		a.download = `${invoice.invoice_number || "invoice"}.csv`;
		a.click();
		URL.revokeObjectURL(url);
	};

	const exportPDF = (invoice: ClientInvoice) => {
		// If bundled PDF exists, download it directly
		if (invoice.bundled_pdf_url) {
			const link = document.createElement("a");
			link.href = invoice.bundled_pdf_url;
			link.download =
				invoice.bundled_pdf_name || `${invoice.invoice_number}.pdf`;
			link.target = "_blank";
			document.body.appendChild(link);
			link.click();
			document.body.removeChild(link);
			return;
		}

		// Fallback to print dialog if no bundled PDF
		const printWindow = window.open("", "_blank");
		if (!printWindow) {
			toast.error("Please allow popups to export PDF");
			return;
		}

		const itemsHtml = (invoice.items || [])
			.map(
				(item) => `
      <tr>
        <td style="padding: 10px; border-bottom: 1px solid #eee;">${item.description || "-"}</td>
        <td style="padding: 10px; border-bottom: 1px solid #eee; text-align: right;">$${Number(item.amount).toLocaleString("en-AU", { minimumFractionDigits: 2 })}</td>
        <td style="padding: 10px; border-bottom: 1px solid #eee; text-align: right;">${item.margin_percent}%</td>
        <td style="padding: 10px; border-bottom: 1px solid #eee; text-align: right;">$${Number(item.margin_amount).toLocaleString("en-AU", { minimumFractionDigits: 2 })}</td>
        <td style="padding: 10px; border-bottom: 1px solid #eee; text-align: right; font-weight: 500;">$${Number(item.total).toLocaleString("en-AU", { minimumFractionDigits: 2 })}</td>
      </tr>
    `,
			)
			.join("");

		const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Invoice ${invoice.invoice_number}</title>
        <style>
          body { font-family: Arial, sans-serif; padding: 40px; max-width: 900px; margin: 0 auto; color: #333; }
          h1 { color: #1a1a1a; margin-bottom: 8px; font-size: 28px; }
          .header { margin-bottom: 30px; border-bottom: 2px solid #333; padding-bottom: 20px; }
          .meta { color: #666; margin-bottom: 30px; }
          .meta p { margin: 4px 0; }
          table { width: 100%; border-collapse: collapse; margin-top: 20px; }
          th { background: #f5f5f5; padding: 12px 10px; text-align: left; font-weight: 600; border-bottom: 2px solid #ddd; }
          th:not(:first-child) { text-align: right; }
          .totals-row td { background: #f9f9f9; font-weight: 600; padding: 12px 10px; }
          .grand-total td { background: #333; color: white; font-size: 1.1em; }
          .notes { margin-top: 30px; padding: 16px; background: #f9f9f9; border-radius: 4px; }
          @media print { body { padding: 20px; } }
        </style>
      </head>
      <body>
        ${
					invoice.company_logo_url || builderLogoUrl || builderCompanyName
						? `
        <div style="display: flex; align-items: center; gap: 12px; margin-bottom: 20px; padding-bottom: 16px; border-bottom: 1px solid #eee;">
          ${invoice.company_logo_url || builderLogoUrl ? `<img src="${invoice.company_logo_url || builderLogoUrl}" alt="Logo" style="height: 48px; width: 48px; object-fit: contain; border-radius: 8px;" />` : ""}
          ${builderCompanyName ? `<div><strong style="font-size: 16px;">${builderCompanyName}</strong>${invoice.builder_abn ? `<br/><span style="font-size: 12px; color: #666;">ABN: ${invoice.builder_abn}</span>` : ""}</div>` : ""}
        </div>
        `
						: ""
				}
        <div class="header">
          <h1>INVOICE</h1>
          <p style="color: #666; margin: 0; font-size: 18px;">${invoice.invoice_number}</p>
        </div>
        
        <div class="meta">
          <div style="display: flex; justify-content: space-between;">
            <div>
              ${invoice.client_name ? `<p><strong>Bill To:</strong></p><p>${invoice.client_name}</p>` : ""}
              ${invoice.client_email ? `<p>${invoice.client_email}</p>` : ""}
            </div>
            <div style="text-align: right;">
              <p><strong>Project:</strong> ${projectName}</p>
              <p><strong>Date:</strong> ${format(new Date(invoice.invoice_date), "dd MMMM yyyy")}</p>
              ${invoice.due_date ? `<p><strong>Due:</strong> ${format(new Date(invoice.due_date), "dd MMMM yyyy")}</p>` : ""}
            </div>
          </div>
        </div>

        <table>
          <thead>
            <tr>
              <th>Description</th>
              <th>Amount</th>
              <th>Margin</th>
              <th>Margin $</th>
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            ${itemsHtml}
            <tr class="totals-row">
              <td colspan="4" style="text-align: right;">Subtotal</td>
              <td style="text-align: right;">$${Number(invoice.subtotal).toLocaleString("en-AU", { minimumFractionDigits: 2 })}</td>
            </tr>
            <tr class="totals-row">
              <td colspan="4" style="text-align: right;">Total Margin</td>
              <td style="text-align: right;">$${Number(invoice.margin_amount).toLocaleString("en-AU", { minimumFractionDigits: 2 })}</td>
            </tr>
            <tr class="totals-row grand-total">
              <td colspan="4" style="text-align: right;">TOTAL DUE</td>
              <td style="text-align: right;">$${Number(invoice.total).toLocaleString("en-AU", { minimumFractionDigits: 2 })}</td>
            </tr>
          </tbody>
        </table>
        
        ${invoice.notes ? `<div class="notes"><strong>Notes:</strong><br/>${invoice.notes}</div>` : ""}
        
        <script>window.onload = function() { window.print(); }</script>
      </body>
      </html>
    `;

		printWindow.document.write(html);
		printWindow.document.close();
	};

	if (loading) {
		return (
			<div className="flex items-center justify-center py-12">
				<Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
			</div>
		);
	}

	return (
		<div className="space-y-6">
			{/* Pending Subcontractor Invoices - Main Section */}
			<Card>
				<CardHeader>
					<CardTitle className="flex items-center gap-2">
						<Receipt className="h-5 w-5" />
						Pending Subcontractor Invoices
					</CardTitle>
					<CardDescription>
						Select invoices and add your margin to generate a client invoice
					</CardDescription>
				</CardHeader>
				<CardContent className="space-y-4">
					{pendingInvoices.length === 0 ? (
						<div className="py-8 text-center">
							<FileText className="mx-auto mb-3 h-10 w-10 text-muted-foreground" />
							<p className="text-muted-foreground">No pending invoices</p>
							<p className="mt-1 text-muted-foreground text-sm">
								Upload subcontractor invoices to get started
							</p>
						</div>
					) : (
						<>
							{/* Default Margin Controls */}
							<div className="flex flex-wrap items-end gap-4 border-b pb-4">
								<div className="space-y-1.5">
									<Label className="text-xs">Default Margin %</Label>
									<Input
										type="number"
										step="0.1"
										value={defaultMargin}
										onChange={(e) => setDefaultMargin(e.target.value)}
										className="h-9 w-20"
									/>
								</div>
								<Button
									variant="outline"
									size="sm"
									onClick={applyDefaultMarginToAll}
								>
									Apply to All
								</Button>

								{/* Margin basis toggle */}
								<div className="flex items-center gap-2 rounded-lg border border-border bg-muted/40 px-3 py-1.5">
									<Label className="whitespace-nowrap text-muted-foreground text-xs">
										Margin on:
									</Label>
									<button
										type="button"
										onClick={() => setMarginOnExGst(true)}
										className={`rounded-md px-2.5 py-1 font-medium text-xs transition-colors ${
											marginOnExGst
												? "bg-primary text-primary-foreground shadow-sm"
												: "text-muted-foreground hover:text-foreground"
										}`}
									>
										Ex-GST
									</button>
									<button
										type="button"
										onClick={() => setMarginOnExGst(false)}
										className={`rounded-md px-2.5 py-1 font-medium text-xs transition-colors ${
											!marginOnExGst
												? "bg-primary text-primary-foreground shadow-sm"
												: "text-muted-foreground hover:text-foreground"
										}`}
									>
										Inc-GST
									</button>
								</div>

								<div className="ml-auto flex items-center gap-2">
									<Checkbox
										checked={
											pendingInvoices.length > 0 &&
											pendingInvoices.every((inv) => inv.selected)
										}
										onCheckedChange={toggleSelectAll}
									/>
									<Label className="text-sm">Select All</Label>
								</div>
							</div>

							{/* Margin basis explanation */}
							<p className="-mt-2 text-muted-foreground text-xs">
								{marginOnExGst
									? "💡 Margin is calculated on the Ex-GST amount (invoice ÷ 1.1). This is the standard approach."
									: "💡 Margin is calculated on the full invoice amount including GST."}
							</p>

							{/* Invoices Table */}
							<div className="overflow-hidden rounded-lg border">
								<Table>
									<TableHeader>
										<TableRow>
											<TableHead className="w-12" />
											<TableHead>Description</TableHead>
											<TableHead>From</TableHead>
											<TableHead className="text-right">Amount</TableHead>
											<TableHead className="w-24 text-right">
												Margin %
											</TableHead>
											<TableHead className="text-right">Client Total</TableHead>
										</TableRow>
									</TableHeader>
									<TableBody>
										{pendingInvoices.map((inv) => {
											const { marginAmount, total } = calculateLineTotal(
												inv.amount,
												inv.marginPercent,
											);
											return (
												<TableRow
													key={inv.id}
													className={inv.selected ? "bg-primary/5" : ""}
												>
													<TableCell>
														<Checkbox
															checked={inv.selected}
															onCheckedChange={() => toggleSelect(inv.id)}
														/>
													</TableCell>
													<TableCell className="max-w-[200px] font-medium">
														<div className="truncate">{inv.description}</div>
														<div className="text-muted-foreground text-xs">
															{format(
																new Date(inv.invoice_date),
																"dd MMM yyyy",
															)}
														</div>
													</TableCell>
													<TableCell className="text-muted-foreground text-sm">
														{inv.uploader_name}
													</TableCell>
													<TableCell className="text-right">
														$
														{Number(inv.amount).toLocaleString("en-AU", {
															minimumFractionDigits: 2,
														})}
													</TableCell>
													<TableCell>
														<Input
															type="number"
															step="0.1"
															value={inv.marginPercent}
															onChange={(e) =>
																updateMargin(inv.id, e.target.value)
															}
															className="ml-auto h-8 w-16 text-right"
														/>
													</TableCell>
													<TableCell className="text-right font-medium">
														$
														{total.toLocaleString("en-AU", {
															minimumFractionDigits: 2,
														})}
													</TableCell>
												</TableRow>
											);
										})}
									</TableBody>
								</Table>
							</div>

							{/* Totals & Generate */}
							{selectedInvoices.length > 0 && (
								<div className="space-y-4 border-t pt-4">
									{/* GST Toggle */}
									{isGstRegistered && (
										<div className="flex items-center justify-between rounded-lg border border-green-200 bg-green-50 p-3 dark:border-green-900 dark:bg-green-950/20">
											<div className="flex items-center gap-3">
												<Badge
													variant="outline"
													className="border-green-300 bg-green-100 text-green-700"
												>
													GST Registered
												</Badge>
												<span className="text-muted-foreground text-sm">
													Add 10% GST to invoice?
												</span>
											</div>
											<Switch
												checked={includeGst}
												onCheckedChange={setIncludeGst}
											/>
										</div>
									)}

									{/* Summary */}
									<div className="rounded-lg bg-muted p-4">
										<div
											className={`mb-3 grid gap-4 text-sm ${includeGst ? "grid-cols-4" : "grid-cols-3"}`}
										>
											<div>
												<p className="text-muted-foreground">Subtotal</p>
												<p className="font-semibold">
													$
													{invoiceTotals.subtotal.toLocaleString("en-AU", {
														minimumFractionDigits: 2,
													})}
												</p>
											</div>
											<div>
												<p className="text-muted-foreground">Your Margin</p>
												<p className="font-semibold text-green-600">
													$
													{invoiceTotals.totalMargin.toLocaleString("en-AU", {
														minimumFractionDigits: 2,
													})}
												</p>
											</div>
											{includeGst && (
												<div>
													<p className="text-muted-foreground">GST (10%)</p>
													<p className="font-semibold">
														$
														{invoiceTotals.gstAmount.toLocaleString("en-AU", {
															minimumFractionDigits: 2,
														})}
													</p>
												</div>
											)}
											<div>
												<p className="text-muted-foreground">Client Total</p>
												<p className="font-bold text-lg">
													$
													{invoiceTotals.grandTotal.toLocaleString("en-AU", {
														minimumFractionDigits: 2,
													})}
												</p>
											</div>
										</div>
									</div>

									{/* Invoice Details */}
									<div className="grid grid-cols-2 gap-4 md:grid-cols-4">
										<div className="space-y-1.5">
											<Label className="text-xs">Invoice #</Label>
											<Input
												value={invoiceNumber}
												onChange={(e) => setInvoiceNumber(e.target.value)}
												placeholder="INV-001"
												className="h-9"
											/>
										</div>
										<div className="space-y-1.5">
											<Label className="text-xs">Invoice Date</Label>
											<Input
												type="date"
												value={invoiceDate}
												onChange={(e) => setInvoiceDate(e.target.value)}
												className="h-9"
											/>
										</div>
										<div className="space-y-1.5">
											<Label className="text-xs">Due Date</Label>
											<Input
												type="date"
												value={dueDate}
												onChange={(e) => setDueDate(e.target.value)}
												className="h-9"
											/>
										</div>
										<div className="space-y-1.5">
											<Label className="text-xs">Client Name</Label>
											<Input
												value={clientName}
												onChange={(e) => setClientName(e.target.value)}
												placeholder="Client name"
												className="h-9"
											/>
										</div>
									</div>

									<div className="grid grid-cols-1 gap-4 md:grid-cols-2">
										<div className="space-y-1.5">
											<Label className="text-xs">
												Client Email (for sending)
											</Label>
											<Input
												type="email"
												value={clientEmail}
												onChange={(e) => setClientEmail(e.target.value)}
												placeholder="client@example.com"
												className="h-9"
											/>
										</div>
										<div className="space-y-1.5">
											<Label className="text-xs">
												Attach Document (optional)
											</Label>
											{selectedFile ? (
												<div className="flex h-9 items-center gap-2 rounded-md border bg-muted/50 px-3">
													<FileText className="h-4 w-4 text-muted-foreground" />
													<span className="flex-1 truncate text-sm">
														{selectedFile.name}
													</span>
													<Button
														variant="ghost"
														size="sm"
														className="h-6 px-2"
														onClick={() => setSelectedFile(null)}
													>
														×
													</Button>
												</div>
											) : (
												<label className="flex h-9 cursor-pointer items-center gap-2 rounded-md border px-3 transition-colors hover:bg-muted/50">
													<Upload className="h-4 w-4 text-muted-foreground" />
													<span className="text-muted-foreground text-sm">
														Upload PDF
													</span>
													<input
														type="file"
														className="hidden"
														accept=".pdf,.jpg,.jpeg,.png,.webp"
														onChange={handleFileChange}
													/>
												</label>
											)}
										</div>
									</div>

									<div className="space-y-1.5">
										<Label className="text-xs">Notes (optional)</Label>
										<Textarea
											value={notes}
											onChange={(e) => setNotes(e.target.value)}
											placeholder="Payment terms, additional notes..."
											rows={2}
										/>
									</div>

									{/* Payment Details */}
									<div className="rounded-lg border">
										<button
											type="button"
											onClick={() => setShowPaymentDetails(!showPaymentDetails)}
											className="flex w-full items-center justify-between rounded-lg px-4 py-3 font-medium text-sm transition-colors hover:bg-muted/50"
										>
											<span className="flex items-center gap-2">
												<CreditCard className="h-4 w-4" />
												Payment Details on Invoice
												{(paymentBsb || paymentAccountNumber) && (
													<Badge variant="secondary" className="text-xs">
														Configured
													</Badge>
												)}
											</span>
											{showPaymentDetails ? (
												<ChevronUp className="h-4 w-4" />
											) : (
												<ChevronDown className="h-4 w-4" />
											)}
										</button>
										{showPaymentDetails && (
											<div className="space-y-3 border-t px-4 pb-4">
												<p className="pt-3 text-muted-foreground text-xs">
													These details will appear on the invoice. Defaults
													come from your profile — you can override per invoice.
												</p>
												<div className="grid grid-cols-3 gap-3">
													<div className="space-y-1">
														<Label className="text-xs">Account Name</Label>
														<Input
															value={paymentAccountName}
															onChange={(e) =>
																setPaymentAccountName(e.target.value)
															}
															placeholder="Account name"
															className="h-8 text-sm"
														/>
													</div>
													<div className="space-y-1">
														<Label className="text-xs">BSB</Label>
														<Input
															value={paymentBsb}
															onChange={(e) => setPaymentBsb(e.target.value)}
															placeholder="XXX-XXX"
															className="h-8 text-sm"
														/>
													</div>
													<div className="space-y-1">
														<Label className="text-xs">Account #</Label>
														<Input
															value={paymentAccountNumber}
															onChange={(e) =>
																setPaymentAccountNumber(e.target.value)
															}
															placeholder="XXXXXXXX"
															className="h-8 text-sm"
														/>
													</div>
												</div>
												<div className="grid grid-cols-2 gap-3">
													<div className="space-y-1">
														<Label className="text-xs">ABN</Label>
														<Input
															value={builderAbn}
															onChange={(e) => setBuilderAbn(e.target.value)}
															placeholder="XX XXX XXX XXX"
															className="h-8 text-sm"
														/>
													</div>
													<div className="space-y-1">
														<Label className="text-xs">
															Additional Instructions
														</Label>
														<Input
															value={paymentInstructions}
															onChange={(e) =>
																setPaymentInstructions(e.target.value)
															}
															placeholder="PayID, terms, etc."
															className="h-8 text-sm"
														/>
													</div>
												</div>
											</div>
										)}
									</div>

									<Button
										onClick={handleGenerateInvoice}
										disabled={creating}
										className="w-full"
										size="lg"
									>
										{creating && (
											<Loader2 className="mr-2 h-4 w-4 animate-spin" />
										)}
										<Send className="mr-2 h-4 w-4" />
										Generate Client Invoice ({selectedInvoices.length} item
										{selectedInvoices.length !== 1 ? "s" : ""})
									</Button>
								</div>
							)}
						</>
					)}
				</CardContent>
			</Card>

			{/* Receipt Cost Items */}
			{receiptCostItems.length > 0 && (
				<Card>
					<CardHeader
						className="cursor-pointer"
						onClick={() => setShowReceiptItems(!showReceiptItems)}
					>
						<div className="flex items-center justify-between">
							<CardTitle className="flex items-center gap-2 text-base">
								<Tag className="h-5 w-5" />
								Receipt Cost Items ({receiptCostItems.length} uninvoiced)
							</CardTitle>
							{showReceiptItems ? (
								<ChevronUp className="h-5 w-5 text-muted-foreground" />
							) : (
								<ChevronDown className="h-5 w-5 text-muted-foreground" />
							)}
						</div>
						<CardDescription>
							Itemised costs from uploaded receipts with your margin — select
							items to include in a client invoice
						</CardDescription>
					</CardHeader>
					{showReceiptItems && (
						<CardContent className="space-y-3 pt-0">
							<div className="overflow-hidden rounded-lg border">
								<Table>
									<TableHeader>
										<TableRow>
											<TableHead className="w-10">
												<Checkbox
													checked={
														receiptCostItems.length > 0 &&
														receiptCostItems.every((i) => i.selected)
													}
													onCheckedChange={() => {
														const allSelected = receiptCostItems.every(
															(i) => i.selected,
														);
														setReceiptCostItems((prev) =>
															prev.map((i) => ({
																...i,
																selected: !allSelected,
															})),
														);
													}}
												/>
											</TableHead>
											<TableHead>Category</TableHead>
											<TableHead>Description</TableHead>
											<TableHead>Receipt</TableHead>
											<TableHead className="text-right">Cost</TableHead>
											<TableHead className="text-right">Margin</TableHead>
											<TableHead className="text-right">Total</TableHead>
										</TableRow>
									</TableHeader>
									<TableBody>
										{receiptCostItems.map((item) => (
											<TableRow
												key={item.id}
												className={item.selected ? "bg-primary/5" : ""}
											>
												<TableCell>
													<Checkbox
														checked={item.selected}
														onCheckedChange={() => {
															setReceiptCostItems((prev) =>
																prev.map((i) =>
																	i.id === item.id
																		? { ...i, selected: !i.selected }
																		: i,
																),
															);
														}}
													/>
												</TableCell>
												<TableCell>
													<Badge variant="outline" className="text-xs">
														{item.category}
													</Badge>
												</TableCell>
												<TableCell className="font-medium">
													{item.description}
												</TableCell>
												<TableCell className="max-w-[120px] truncate text-muted-foreground text-xs">
													{item.receipt_name ? (
														<a
															href={item.receipt_url || "#"}
															target="_blank"
															rel="noopener noreferrer"
															className="hover:underline"
														>
															{item.receipt_name}
														</a>
													) : (
														"—"
													)}
												</TableCell>
												<TableCell className="text-right">
													$
													{Number(item.cost).toLocaleString("en-AU", {
														minimumFractionDigits: 2,
													})}
												</TableCell>
												<TableCell className="text-right text-muted-foreground">
													{item.margin_percent}%
												</TableCell>
												<TableCell className="text-right font-medium">
													$
													{Number(item.total).toLocaleString("en-AU", {
														minimumFractionDigits: 2,
													})}
												</TableCell>
											</TableRow>
										))}
									</TableBody>
								</Table>
							</div>

							{receiptCostItems.some((i) => i.selected) && (
								<div className="flex items-center justify-between rounded-lg bg-muted p-3">
									<div className="text-sm">
										<span className="font-medium">
											{receiptCostItems.filter((i) => i.selected).length} items
											selected
										</span>
										<span className="ml-3 text-muted-foreground">
											Total: $
											{receiptCostItems
												.filter((i) => i.selected)
												.reduce((sum, i) => sum + Number(i.total), 0)
												.toLocaleString("en-AU", { minimumFractionDigits: 2 })}
										</span>
									</div>
									<Button
										size="sm"
										onClick={async () => {
											const selectedItems = receiptCostItems.filter(
												(i) => i.selected,
											);
											if (!profile || selectedItems.length === 0) return;

											setCreating(true);
											try {
												const shareToken = `${Date.now().toString(36)}-${Math.random().toString(36).substring(2, 10)}`;
												const subtotal = selectedItems.reduce(
													(s, i) => s + Number(i.cost),
													0,
												);
												const totalMargin = selectedItems.reduce(
													(s, i) => s + Number(i.margin_amount),
													0,
												);
												const grandTotal = selectedItems.reduce(
													(s, i) => s + Number(i.total),
													0,
												);
												const gstAmount = includeGst
													? grandTotal * GST_RATE
													: 0;

												// Create client invoice from receipt items
												const { data: invoiceData, error: invoiceError } =
													await supabase
														.from("client_invoices")
														.insert({
															project_id: projectId,
															invoice_number: `INV-${Date.now().toString().slice(-6)}`,
															invoice_date: format(new Date(), "yyyy-MM-dd"),
															client_name: clientName || null,
															client_email: clientEmail || null,
															subtotal,
															margin_percent: 0,
															margin_amount: totalMargin,
															total: grandTotal + gstAmount,
															gst_included: includeGst,
															gst_amount: gstAmount,
															notes: `Generated from ${selectedItems.length} receipt cost item(s)`,
															created_by: profile.id,
															share_token: shareToken,
															payment_bsb: paymentBsb || null,
															payment_account_number:
																paymentAccountNumber || null,
															payment_account_name: paymentAccountName || null,
															payment_instructions: paymentInstructions || null,
															builder_abn: builderAbn || null,
															company_logo_url: builderLogoUrl || null,
														} as any)
														.select()
														.single();

												if (invoiceError) throw invoiceError;

												// Mark receipt items as invoiced
												const ids = selectedItems.map((i) => i.id);
												await supabase
													.from("project_receipt_items")
													.update({
														invoiced: true,
														client_invoice_id: invoiceData.id,
													})
													.in("id", ids);

												toast.success(
													"Client invoice created from receipt items!",
												);
												fetchData();
											} catch (error: any) {
												toast.error(
													error.message || "Failed to create invoice",
												);
											} finally {
												setCreating(false);
											}
										}}
										disabled={creating}
									>
										{creating ? (
											<Loader2 className="mr-2 h-4 w-4 animate-spin" />
										) : (
											<Send className="mr-2 h-4 w-4" />
										)}
										Create Invoice from Receipt Items
									</Button>
								</div>
							)}
						</CardContent>
					)}
				</Card>
			)}

			{/* Past Client Invoices */}
			{clientInvoices.length > 0 && (
				<Card>
					<CardHeader
						className="cursor-pointer"
						onClick={() => setShowPastInvoices(!showPastInvoices)}
					>
						<div className="flex items-center justify-between">
							<CardTitle className="text-base">
								Generated Client Invoices ({clientInvoices.length})
							</CardTitle>
							{showPastInvoices ? (
								<ChevronUp className="h-5 w-5 text-muted-foreground" />
							) : (
								<ChevronDown className="h-5 w-5 text-muted-foreground" />
							)}
						</div>
					</CardHeader>
					{showPastInvoices && (
						<CardContent className="space-y-3 pt-0">
							{clientInvoices.map((invoice) => (
								<div
									key={invoice.id}
									className="flex items-start justify-between gap-4 rounded-lg border p-3"
								>
									<div className="min-w-0 flex-1">
										<div className="mb-1 flex items-center gap-3">
											<span className="font-semibold">
												{invoice.invoice_number}
											</span>
											<span className="text-muted-foreground text-sm">
												{format(new Date(invoice.invoice_date), "dd MMM yyyy")}
											</span>
											{invoice.client_name && (
												<span className="text-muted-foreground text-sm">
													• {invoice.client_name}
												</span>
											)}
										</div>
										<div className="flex items-center gap-4 text-sm">
											<span>
												Subtotal: $
												{Number(invoice.subtotal).toLocaleString("en-AU", {
													minimumFractionDigits: 2,
												})}
											</span>
											<span className="text-green-600">
												+$
												{Number(invoice.margin_amount).toLocaleString("en-AU", {
													minimumFractionDigits: 2,
												})}
											</span>
											{invoice.gst_included &&
												invoice.gst_amount &&
												invoice.gst_amount > 0 && (
													<span className="text-muted-foreground">
														GST: $
														{Number(invoice.gst_amount).toLocaleString(
															"en-AU",
															{ minimumFractionDigits: 2 },
														)}
													</span>
												)}
											<span className="font-semibold">
												Total: $
												{Number(invoice.total).toLocaleString("en-AU", {
													minimumFractionDigits: 2,
												})}
											</span>
										</div>
									</div>
									<div className="flex items-center gap-1">
										<Button
											variant="ghost"
											size="icon"
											onClick={() => handleView(invoice)}
											title="View"
										>
											<Eye className="h-4 w-4" />
										</Button>
										<Button
											variant="ghost"
											size="icon"
											onClick={() => exportPDF(invoice)}
											title="Download PDF"
										>
											<Download className="h-4 w-4" />
										</Button>
										<Button
											variant="ghost"
											size="icon"
											onClick={() => copyShareLink(invoice)}
											title="Copy share link"
										>
											<Link2 className="h-4 w-4" />
										</Button>
										<Button
											variant="ghost"
											size="icon"
											onClick={() => sendEmail(invoice)}
											disabled={sendingEmail}
											title="Send email"
										>
											<Mail className="h-4 w-4" />
										</Button>
										<Button
											variant="ghost"
											size="icon"
											className="text-destructive hover:text-destructive"
											onClick={() => handleDelete(invoice.id)}
											title="Delete"
										>
											<Trash2 className="h-4 w-4" />
										</Button>
									</div>
								</div>
							))}
						</CardContent>
					)}
				</Card>
			)}

			{/* View Invoice Dialog - Polished design matching shared invoice */}
			<Dialog open={viewDialogOpen} onOpenChange={setViewDialogOpen}>
				<DialogContent className="flex max-h-[90vh] flex-col p-0 sm:max-w-[700px]">
					{selectedInvoice && (
						<>
							{/* Header */}
							<div className="border-b px-6 py-5">
								<div className="flex items-start justify-between">
									<div className="flex items-center gap-4">
										{selectedInvoice.company_logo_url ? (
											<img
												src={selectedInvoice.company_logo_url}
												alt="Company logo"
												className="h-12 w-12 rounded-lg object-contain"
											/>
										) : builderLogoUrl ? (
											<img
												src={builderLogoUrl}
												alt="Company logo"
												className="h-12 w-12 rounded-lg object-contain"
											/>
										) : null}
										<div>
											<h2 className="font-bold text-3xl tracking-tight">
												INVOICE
											</h2>
											<p className="mt-1 text-lg text-muted-foreground">
												{selectedInvoice.invoice_number}
											</p>
										</div>
									</div>
									<div className="text-right">
										<p className="text-muted-foreground text-sm">Date</p>
										<p className="font-medium">
											{format(
												new Date(selectedInvoice.invoice_date),
												"dd MMMM yyyy",
											)}
										</p>
										{selectedInvoice.due_date && (
											<>
												<p className="mt-2 text-muted-foreground text-sm">
													Due Date
												</p>
												<p className="font-medium">
													{format(
														new Date(selectedInvoice.due_date),
														"dd MMMM yyyy",
													)}
												</p>
											</>
										)}
									</div>
								</div>
							</div>

							{/* Content */}
							<div className="flex-1 space-y-6 overflow-y-auto px-6 py-6">
								{selectedInvoice.client_name && (
									<div>
										<p className="text-muted-foreground text-sm">Bill To</p>
										<p className="font-medium text-lg">
											{selectedInvoice.client_name}
										</p>
										{selectedInvoice.client_email && (
											<p className="text-muted-foreground text-sm">
												{selectedInvoice.client_email}
											</p>
										)}
									</div>
								)}

								{/* Line Items Table */}
								<div className="overflow-hidden rounded-lg border">
									<Table>
										<TableHeader>
											<TableRow>
												<TableHead className="w-[50%]">Description</TableHead>
												<TableHead className="text-right">Amount</TableHead>
												<TableHead className="text-right">Margin</TableHead>
												<TableHead className="text-right">Total</TableHead>
											</TableRow>
										</TableHeader>
										<TableBody>
											{(selectedInvoice.items || []).map((item) => (
												<TableRow key={item.id}>
													<TableCell className="font-medium">
														{item.description || "-"}
													</TableCell>
													<TableCell className="text-right">
														$
														{Number(item.amount).toLocaleString("en-AU", {
															minimumFractionDigits: 2,
														})}
													</TableCell>
													<TableCell className="text-right text-muted-foreground">
														{item.margin_percent}%
													</TableCell>
													<TableCell className="text-right font-medium">
														$
														{Number(item.total).toLocaleString("en-AU", {
															minimumFractionDigits: 2,
														})}
													</TableCell>
												</TableRow>
											))}
										</TableBody>
									</Table>
								</div>

								{/* Totals */}
								<div className="flex justify-end">
									<div className="w-full max-w-xs space-y-2">
										<div className="flex justify-between py-2">
											<span className="text-muted-foreground">Subtotal</span>
											<span>
												$
												{Number(selectedInvoice.subtotal).toLocaleString(
													"en-AU",
													{ minimumFractionDigits: 2 },
												)}
											</span>
										</div>
										<div className="flex justify-between py-2">
											<span className="text-muted-foreground">
												Total Margin
											</span>
											<span>
												$
												{Number(selectedInvoice.margin_amount).toLocaleString(
													"en-AU",
													{ minimumFractionDigits: 2 },
												)}
											</span>
										</div>
										{selectedInvoice.gst_included &&
											selectedInvoice.gst_amount &&
											selectedInvoice.gst_amount > 0 && (
												<div className="flex justify-between py-2">
													<span className="text-muted-foreground">
														GST (10%)
													</span>
													<span>
														$
														{Number(selectedInvoice.gst_amount).toLocaleString(
															"en-AU",
															{ minimumFractionDigits: 2 },
														)}
													</span>
												</div>
											)}
										<div className="flex justify-between border-foreground border-t-2 py-3 font-bold text-lg">
											<span>
												Total Due{" "}
												{selectedInvoice.gst_included ? "(inc. GST)" : ""}
											</span>
											<span>
												$
												{Number(selectedInvoice.total).toLocaleString("en-AU", {
													minimumFractionDigits: 2,
												})}
											</span>
										</div>
									</div>
								</div>

								{selectedInvoice.notes && (
									<div className="border-t pt-4">
										<p className="mb-2 text-muted-foreground text-sm">Notes</p>
										<p className="whitespace-pre-wrap text-sm">
											{selectedInvoice.notes}
										</p>
									</div>
								)}

								{/* Payment Details */}
								{(selectedInvoice.payment_bsb ||
									selectedInvoice.payment_account_number ||
									selectedInvoice.payment_instructions ||
									selectedInvoice.builder_abn) && (
									<div className="border-t pt-4">
										<p className="mb-3 flex items-center gap-2 font-medium text-sm">
											<CreditCard className="h-4 w-4" />
											Payment Details
										</p>
										<div className="grid grid-cols-2 gap-3 text-sm">
											{selectedInvoice.payment_account_name && (
												<div>
													<p className="text-muted-foreground text-xs">
														Account Name
													</p>
													<p className="font-medium">
														{selectedInvoice.payment_account_name}
													</p>
												</div>
											)}
											{selectedInvoice.payment_bsb && (
												<div>
													<p className="text-muted-foreground text-xs">BSB</p>
													<p className="font-medium">
														{selectedInvoice.payment_bsb}
													</p>
												</div>
											)}
											{selectedInvoice.payment_account_number && (
												<div>
													<p className="text-muted-foreground text-xs">
														Account Number
													</p>
													<p className="font-medium">
														{selectedInvoice.payment_account_number}
													</p>
												</div>
											)}
											{selectedInvoice.builder_abn && (
												<div>
													<p className="text-muted-foreground text-xs">ABN</p>
													<p className="font-medium">
														{selectedInvoice.builder_abn}
													</p>
												</div>
											)}
										</div>
										{selectedInvoice.payment_instructions && (
											<div className="mt-2 text-sm">
												<p className="text-muted-foreground text-xs">
													Payment Instructions
												</p>
												<p>{selectedInvoice.payment_instructions}</p>
											</div>
										)}
									</div>
								)}
							</div>

							{/* Footer Actions */}
							<div className="flex flex-wrap justify-end gap-2 border-t px-6 py-4">
								{selectedInvoice.bundled_pdf_url && (
									<Button variant="outline" size="sm" asChild>
										<a
											href={selectedInvoice.bundled_pdf_url}
											target="_blank"
											rel="noopener noreferrer"
										>
											<FileText className="mr-2 h-4 w-4" />
											View Attachments
										</a>
									</Button>
								)}
								<Button
									variant="outline"
									size="sm"
									onClick={() => copyShareLink(selectedInvoice)}
								>
									<Link2 className="mr-2 h-4 w-4" />
									Copy Link
								</Button>
								<Button
									variant="outline"
									size="sm"
									onClick={() => exportPDF(selectedInvoice)}
								>
									<Download className="mr-2 h-4 w-4" />
									Download PDF
								</Button>
								<Button
									size="sm"
									onClick={() => sendEmail(selectedInvoice)}
									disabled={sendingEmail}
								>
									{sendingEmail && (
										<Loader2 className="mr-2 h-4 w-4 animate-spin" />
									)}
									<Mail className="mr-2 h-4 w-4" />
									Email
								</Button>
							</div>
						</>
					)}
				</DialogContent>
			</Dialog>
		</div>
	);
}
