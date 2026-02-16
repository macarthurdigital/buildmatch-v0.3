'use client';

import { useState } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import SubcontractorInvoicesTab from './SubcontractorInvoicesTab';
import ClientInvoicesTab from './ClientInvoicesTab';
import FeatureGate from '@/components/portal/FeatureGate';

interface ProjectInvoicesSectionProps {
  projectId: string;
  projectName: string;
}

export default function ProjectInvoicesSection({ projectId, projectName }: ProjectInvoicesSectionProps) {
  const [activeTab, setActiveTab] = useState('subcontractor');

  return (
    <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
      {/* Mobile: dropdown */}
      <div className="mb-4 w-full sm:hidden">
        <Select value={activeTab} onValueChange={setActiveTab}>
          <SelectTrigger className="w-full">
            <SelectValue placeholder="Invoices" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="subcontractor">Subcontractor Invoices</SelectItem>
            <SelectItem value="client">Client Invoices</SelectItem>
          </SelectContent>
        </Select>
      </div>
      {/* Desktop: tab list */}
      <TabsList className="mb-4 hidden sm:inline-flex">
        <TabsTrigger value="subcontractor">Subcontractor Invoices</TabsTrigger>
        <TabsTrigger value="client">Client Invoices</TabsTrigger>
      </TabsList>

      <TabsContent value="subcontractor" className="mt-4 sm:mt-4">
        <SubcontractorInvoicesTab projectId={projectId} />
      </TabsContent>

      <TabsContent value="client" className="mt-4 sm:mt-4">
        <FeatureGate feature="client_invoicing">
          <ClientInvoicesTab projectId={projectId} projectName={projectName} />
        </FeatureGate>
      </TabsContent>
    </Tabs>
  );
}
