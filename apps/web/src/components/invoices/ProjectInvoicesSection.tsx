import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import SubcontractorInvoicesTab from './SubcontractorInvoicesTab';
import ClientInvoicesTab from './ClientInvoicesTab';
import FeatureGate from '@/components/portal/FeatureGate';

interface ProjectInvoicesSectionProps {
  projectId: string;
  projectName: string;
}

export default function ProjectInvoicesSection({ projectId, projectName }: ProjectInvoicesSectionProps) {
  return (
    <Tabs defaultValue="subcontractor" className="w-full">
      <TabsList className="mb-4">
        <TabsTrigger value="subcontractor">Subcontractor Invoices</TabsTrigger>
        <TabsTrigger value="client">Client Invoices</TabsTrigger>
      </TabsList>

      <TabsContent value="subcontractor">
        <SubcontractorInvoicesTab projectId={projectId} />
      </TabsContent>

      <TabsContent value="client">
        <FeatureGate feature="client_invoicing">
          <ClientInvoicesTab projectId={projectId} projectName={projectName} />
        </FeatureGate>
      </TabsContent>
    </Tabs>
  );
}
