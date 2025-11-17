"use client";

import { useState, useEffect } from "react";
import { Text, Button } from "frosted-ui";
import { 
  TrendingUp, 
  Calendar, 
  UserPlus, 
  CreditCard, 
  Flame,
  Circle,
  Clock,
  Send,
  FileEdit,
  CheckCircle
} from "lucide-react";
import { Textarea } from "@/components/shadcn/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/shadcn/select";
import type { Creator } from "@/lib/types";

interface CreatorCRMPanelProps {
  creator: Creator | null;
  conversationId: string | null;
}

// LocalStorage keys
const CREATOR_NOTES_KEY = "creator_notes";
const CREATOR_TAGS_KEY = "creator_tags";
const CREATOR_CONTRACT_STATUS_KEY = "creator_contract_status";
const CREATOR_STATUS_KEY = "creator_status";

type ContractStatus = "Not Started" | "Pending" | "Sent" | "Revisions" | "Signed";
type CreatorStatus = "Bullish" | "Midterms" | "Creating Accounts" | "Setting Up Payments" | "Warming";

interface CreatorCRMData {
  notes: string;
  tags: string[];
  contractStatus: ContractStatus;
  status: CreatorStatus;
}

// Icon mapping for CreatorStatus
const STATUS_ICON_MAP: Record<CreatorStatus, React.ComponentType<{ className?: string }>> = {
  "Bullish": TrendingUp,
  "Midterms": Calendar,
  "Creating Accounts": UserPlus,
  "Setting Up Payments": CreditCard,
  "Warming": Flame,
};

const CREATOR_STATUSES: CreatorStatus[] = [
  "Bullish",
  "Midterms",
  "Creating Accounts",
  "Setting Up Payments",
  "Warming",
];

const CONTRACT_STATUSES: { value: ContractStatus; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { value: "Not Started", label: "Not Started", icon: Circle },
  { value: "Pending", label: "Pending", icon: Clock },
  { value: "Sent", label: "Sent", icon: Send },
  { value: "Revisions", label: "Revisions", icon: FileEdit },
  { value: "Signed", label: "Signed", icon: CheckCircle },
];

function loadCRMData(creatorId: string): CreatorCRMData {
  if (typeof window === "undefined") {
    return { notes: "", tags: [], contractStatus: "Not Started", status: "Warming" };
  }

  try {
    const notesData = localStorage.getItem(CREATOR_NOTES_KEY);
    const tagsData = localStorage.getItem(CREATOR_TAGS_KEY);
    const contractData = localStorage.getItem(CREATOR_CONTRACT_STATUS_KEY);
    const statusData = localStorage.getItem(CREATOR_STATUS_KEY);

    const allNotes = notesData ? JSON.parse(notesData) : {};
    const allTags = tagsData ? JSON.parse(tagsData) : {};
    const allContract = contractData ? JSON.parse(contractData) : {};
    const allStatus = statusData ? JSON.parse(statusData) : {};

    return {
      notes: allNotes[creatorId] || "",
      tags: allTags[creatorId] || [],
      contractStatus: (allContract[creatorId] || "Not Started") as ContractStatus,
      status: (allStatus[creatorId] || "Warming") as CreatorStatus,
    };
  } catch {
    return { notes: "", tags: [], contractStatus: "Not Started", status: "Warming" };
  }
}

function saveCRMData(creatorId: string, data: Partial<CreatorCRMData>): void {
  if (typeof window === "undefined") return;

  try {
    if (data.notes !== undefined) {
      const notesData = localStorage.getItem(CREATOR_NOTES_KEY);
      const allNotes = notesData ? JSON.parse(notesData) : {};
      allNotes[creatorId] = data.notes;
      localStorage.setItem(CREATOR_NOTES_KEY, JSON.stringify(allNotes));
    }

    if (data.tags !== undefined) {
      const tagsData = localStorage.getItem(CREATOR_TAGS_KEY);
      const allTags = tagsData ? JSON.parse(tagsData) : {};
      allTags[creatorId] = data.tags;
      localStorage.setItem(CREATOR_TAGS_KEY, JSON.stringify(allTags));
    }

    if (data.contractStatus !== undefined) {
      const contractData = localStorage.getItem(CREATOR_CONTRACT_STATUS_KEY);
      const allContract = contractData ? JSON.parse(contractData) : {};
      allContract[creatorId] = data.contractStatus;
      localStorage.setItem(CREATOR_CONTRACT_STATUS_KEY, JSON.stringify(allContract));
    }

    if (data.status !== undefined) {
      const statusData = localStorage.getItem(CREATOR_STATUS_KEY);
      const allStatus = statusData ? JSON.parse(statusData) : {};
      allStatus[creatorId] = data.status;
      localStorage.setItem(CREATOR_STATUS_KEY, JSON.stringify(allStatus));
    }
  } catch {
    // Ignore localStorage errors
  }
}

export function CreatorCRMPanel({ creator }: CreatorCRMPanelProps) {
  const [crmData, setCrmData] = useState<CreatorCRMData>({
    notes: "",
    tags: [],
    contractStatus: "Not Started",
    status: "Warming",
  });
  const [notesDraft, setNotesDraft] = useState("");
  const [isSaved, setIsSaved] = useState(false);

  // Load CRM data when creator changes
  useEffect(() => {
    if (creator?.id) {
      const data = loadCRMData(creator.id);
      setCrmData(data);
      setNotesDraft(data.notes);
    }
  }, [creator?.id]);

  const handleSaveAll = () => {
    if (creator?.id) {
      const updated = { ...crmData, notes: notesDraft };
      setCrmData(updated);
      saveCRMData(creator.id, {
        notes: notesDraft,
        status: crmData.status,
        contractStatus: crmData.contractStatus,
      });
      setIsSaved(true);
      setTimeout(() => setIsSaved(false), 2000);
    }
  };

  const handleContractStatusChange = (status: ContractStatus) => {
    const updated = { ...crmData, contractStatus: status };
    setCrmData(updated);
  };

  const handleStatusChange = (status: CreatorStatus) => {
    const updated = { ...crmData, status };
    setCrmData(updated);
  };

  if (!creator) {
    return (
      <div className="flex h-full flex-col items-center justify-center px-4 text-center border-l border-[#D1D1D6] bg-white">
        <Text size="2" className="text-gray-11">
          Select a conversation to view CRM details
        </Text>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col border-l border-[#D1D1D6] bg-white w-[280px] flex-shrink-0">
      <div className="px-5 py-4 border-b border-[#D1D1D6] flex-shrink-0">
        <Text size="3" weight="bold" className="text-gray-12">
          {creator.name ? `${creator.name}'s Status` : "Creator Status"}
        </Text>
      </div>

      <div className="flex-1 overflow-y-auto px-5 py-5 flex flex-col min-h-0">
        {/* Status Section */}
        <div className="space-y-1 mb-6 flex-shrink-0">
          <Text size="1" weight="medium" className="text-gray-11 uppercase tracking-wide">
            Status
          </Text>
          <Select
            value={crmData.status}
            onValueChange={(value) => handleStatusChange(value as CreatorStatus)}
          >
            <SelectTrigger 
              className="h-9 rounded-[10px] border border-[#D7D7DB] px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-[#28954a] focus:ring-offset-0"
              aria-label="Status"
            >
              <SelectValue>
                <div className="flex items-center gap-2">
                  {(() => {
                    const Icon = STATUS_ICON_MAP[crmData.status];
                    return <Icon className="w-4 h-4 text-gray-11" aria-hidden="true" />;
                  })()}
                  <span>{crmData.status}</span>
                </div>
              </SelectValue>
            </SelectTrigger>
            <SelectContent className="max-h-[300px] p-1 w-[var(--radix-select-trigger-width)]">
              {CREATOR_STATUSES.map((status) => {
                const Icon = STATUS_ICON_MAP[status];
                return (
                  <SelectItem key={status} value={status} className="text-xs py-1.5 pl-2 pr-8 focus:bg-gray-2">
                    <div className="flex items-center gap-2">
                      <Icon className="w-3.5 h-3.5 text-gray-11" aria-hidden="true" />
                      <span>{status}</span>
                    </div>
                  </SelectItem>
                );
              })}
            </SelectContent>
          </Select>
        </div>

        {/* Contract Status */}
        <div className="space-y-1 mb-6 flex-shrink-0">
          <Text size="1" weight="medium" className="text-gray-11 uppercase tracking-wide">
            Contract Status
          </Text>
          <Select
            value={crmData.contractStatus}
            onValueChange={(value) => handleContractStatusChange(value as ContractStatus)}
          >
            <SelectTrigger 
              className="h-9 rounded-[10px] border border-[#D7D7DB] px-3 py-2 text-sm focus:outline-none focus:ring-1 focus:ring-[#28954a] focus:ring-offset-0"
              aria-label="Contract Status"
            >
              <SelectValue>
                <div className="flex items-center gap-2">
                  {(() => {
                    const statusConfig = CONTRACT_STATUSES.find(s => s.value === crmData.contractStatus);
                    const Icon = statusConfig?.icon || Circle;
                    return <Icon className="w-4 h-4 text-gray-11" aria-hidden="true" />;
                  })()}
                  <span>{crmData.contractStatus}</span>
                </div>
              </SelectValue>
            </SelectTrigger>
            <SelectContent className="max-h-[300px] p-1 w-[var(--radix-select-trigger-width)]">
              {CONTRACT_STATUSES.map((status) => {
                const Icon = status.icon;
                return (
                  <SelectItem key={status.value} value={status.value} className="text-xs py-1.5 pl-2 pr-8 focus:bg-gray-2">
                    <div className="flex items-center gap-2">
                      <Icon className="w-3.5 h-3.5 text-gray-11" aria-hidden="true" />
                      <span>{status.label}</span>
                    </div>
                  </SelectItem>
                );
              })}
            </SelectContent>
          </Select>
        </div>

        {/* Notes Section */}
        <div className="space-y-1 pt-6 border-t border-[#E5E5EA] flex-1 flex flex-col min-h-0">
          <Text size="1" weight="medium" className="text-gray-11 uppercase tracking-wide flex-shrink-0">
            Notes
          </Text>
          <Textarea
            value={notesDraft}
            onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => setNotesDraft(e.target.value)}
            placeholder="Add notes about this creator..."
            className="flex-1 min-h-0 text-sm leading-6 resize-none rounded-lg border border-[#D7D7DB] bg-white px-3 py-2 focus:outline-none focus:ring-1 focus:ring-[#28954a] focus:ring-offset-0"
          />
        </div>
      </div>

      {/* Save Button - Moved to bottom */}
      <div className="px-5 py-4 flex-shrink-0">
        <Button
          onClick={handleSaveAll}
          disabled={isSaved}
          className={`w-full h-9 text-sm font-medium transition-colors ${
            isSaved
              ? "bg-[#28954a] text-white hover:bg-[#28954a]"
              : "bg-[#EF4444] text-white hover:bg-[#DC2626]"
          }`}
        >
          {isSaved ? "Saved" : "Save"}
        </Button>
      </div>
    </div>
  );
}

