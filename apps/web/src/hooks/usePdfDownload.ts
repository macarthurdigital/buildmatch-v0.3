import { useState } from 'react';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import { useToast } from '@/hooks/use-toast';
import { sanitizePdfCloneColors } from '@/lib/pdfExport';

interface UsePdfDownloadOptions {
  filename?: string;
  margin?: number;
}

export function usePdfDownload() {
  const [generating, setGenerating] = useState(false);
  const { toast } = useToast();

  const downloadPdf = async (
    elementId: string,
    options: UsePdfDownloadOptions = {}
  ) => {
    const { filename = 'document.pdf', margin = 10 } = options;
    
    setGenerating(true);
    
    try {
      const element = document.getElementById(elementId);
      if (!element) {
        throw new Error('Element not found');
      }

      // Generate canvas from HTML
      const canvas = await html2canvas(element, {
        scale: 2, // Higher quality
        useCORS: true, // Allow cross-origin images
        allowTaint: true,
        backgroundColor: '#ffffff',
        logging: false,
        onclone: (clonedDocument, clonedElement) => {
          const target = (clonedElement ?? clonedDocument.getElementById(elementId)) as HTMLElement | null;
          if (!target) {
            return;
          }

          target
            .querySelectorAll<HTMLElement>('.print\\:hidden')
            .forEach((clonedNode) => {
              clonedNode.style.display = 'none';
            });

          sanitizePdfCloneColors(element, target);

          // Override oklch/oklab CSS variables so html2canvas never parses them from stylesheets
          const docEl = clonedDocument.documentElement;
          const oklchFallbacks: Record<string, string> = {
            '--sidebar': '#fafafa',
            '--sidebar-foreground': '#737373',
            '--sidebar-primary': '#22c55e',
            '--sidebar-primary-foreground': '#171717',
            '--sidebar-accent': '#f5f5f5',
            '--sidebar-accent-foreground': '#171717',
            '--sidebar-border': '#e5e5e5',
            '--sidebar-ring': '#22c55e',
          };
          Object.entries(oklchFallbacks).forEach(([key, value]) => {
            docEl.style.setProperty(key, value, 'important');
          });
        },
      });

      // Calculate PDF dimensions (A4)
      const imgWidth = 210 - (margin * 2); // A4 width in mm minus margins
      const pageHeight = 297 - (margin * 2); // A4 height in mm minus margins
      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      
      // Create PDF
      const pdf = new jsPDF('p', 'mm', 'a4');
      
      let heightLeft = imgHeight;
      let position = margin;
      
      // Add first page
      pdf.addImage(
        canvas.toDataURL('image/png'),
        'PNG',
        margin,
        position,
        imgWidth,
        imgHeight
      );
      heightLeft -= pageHeight;
      
      // Add additional pages if needed
      while (heightLeft > 0) {
        position = heightLeft - imgHeight + margin;
        pdf.addPage();
        pdf.addImage(
          canvas.toDataURL('image/png'),
          'PNG',
          margin,
          position,
          imgWidth,
          imgHeight
        );
        heightLeft -= pageHeight;
      }
      
      // Download PDF
      pdf.save(filename);
      
      toast({ title: 'PDF downloaded successfully!' });
    } catch (error: any) {
      console.error('Error generating PDF:', error);
      toast({
        title: 'Error',
        description: error.message || 'Failed to generate PDF',
        variant: 'destructive',
      });
    } finally {
      setGenerating(false);
    }
  };

  return { downloadPdf, generating };
}
