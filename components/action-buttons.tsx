"use client";

import { Button, Spinner } from "frosted-ui";
import { Rotate16, Export16 } from "@frosted-ui/icons";

interface RefreshButtonProps {
  onClick: () => void;
  disabled?: boolean;
  loading?: boolean;
}

export function RefreshButton({ onClick, disabled, loading }: RefreshButtonProps) {
  return (
    <Button
      color="blue"
      size="2"
      variant="classic"
      onClick={onClick}
      disabled={disabled || loading}
    >
      {loading ? (
        <span className="text-gray-11">
          <Spinner loading={true}>
            <Rotate16 />
          </Spinner>
        </span>
      ) : (
        <Rotate16 />
      )}
      Refresh
    </Button>
  );
}

interface ExportButtonProps {
  onClick: () => void;
  disabled?: boolean;
}

export function ExportButton({ onClick, disabled }: ExportButtonProps) {
  return (
    <Button
      color="blue"
      size="2"
      variant="classic"
      onClick={onClick}
      disabled={disabled}
    >
      <Export16 />
      Export
    </Button>
  );
}

