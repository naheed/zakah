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

import { useCurrency } from "@/hooks/useCurrency";
import { currencySymbol } from "@/lib/region";
import { useState } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { formatCurrency } from "@zakatflow/core";

interface TrustAllocationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  extractedValue: number;
  documentName: string;
  onConfirm: (allocation: { revocable: number; irrevocable: number }) => void;
}

export function TrustAllocationDialog({
  open,
  onOpenChange,
  extractedValue,
  documentName,
  onConfirm,
}: TrustAllocationDialogProps) {
  const [trustType, setTrustType] = useState<"revocable" | "irrevocable" | "split">("revocable");
  const [revocableAmount, setRevocableAmount] = useState(extractedValue);
  const [irrevocableAmount, setIrrevocableAmount] = useState(0);

  const currency = useCurrency();

  const handleTypeChange = (value: string) => {
    const type = value as "revocable" | "irrevocable" | "split";
    setTrustType(type);
    
    if (type === "revocable") {
      setRevocableAmount(extractedValue);
      setIrrevocableAmount(0);
    } else if (type === "irrevocable") {
      setRevocableAmount(0);
      setIrrevocableAmount(extractedValue);
    }
  };

  const handleConfirm = () => {
    onConfirm({
      revocable: trustType === "revocable" ? extractedValue : trustType === "split" ? revocableAmount : 0,
      irrevocable: trustType === "irrevocable" ? extractedValue : trustType === "split" ? irrevocableAmount : 0,
    });
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Categorize Trust Document</DialogTitle>
        </DialogHeader>
        
        <div className="space-y-4 py-4">
          <div className="p-3 bg-accent rounded-lg">
            <p className="text-sm font-semibold">{documentName}</p>
            <p className="text-lg font-semibold text-primary">
              {formatCurrency(extractedValue, currency)}
            </p>
          </div>

          <div className="space-y-3">
            <Label>What type of trust is this?</Label>
            <RadioGroup value={trustType} onValueChange={handleTypeChange}>
              <div className="flex items-center space-x-2 p-3 rounded-lg border border-border hover:bg-accent/50 transition-colors">
                <RadioGroupItem value="revocable" id="revocable" />
                <div className="flex-1">
                  <Label htmlFor="revocable" className="cursor-pointer font-semibold">
                    Revocable Trust
                  </Label>
                  <p className="text-sm text-muted-foreground">
                    You retain control — fully Zakatable
                  </p>
                </div>
              </div>
              
              <div className="flex items-center space-x-2 p-3 rounded-lg border border-border hover:bg-accent/50 transition-colors">
                <RadioGroupItem value="irrevocable" id="irrevocable" />
                <div className="flex-1">
                  <Label htmlFor="irrevocable" className="cursor-pointer font-semibold">
                    Irrevocable Trust
                  </Label>
                  <p className="text-sm text-muted-foreground">
                    May not be Zakatable if you can't access principal
                  </p>
                </div>
              </div>
              
              <div className="flex items-center space-x-2 p-3 rounded-lg border border-border hover:bg-accent/50 transition-colors">
                <RadioGroupItem value="split" id="split" />
                <div className="flex-1">
                  <Label htmlFor="split" className="cursor-pointer font-semibold">
                    Split Between Both
                  </Label>
                  <p className="text-sm text-muted-foreground">
                    Allocate amounts to each type
                  </p>
                </div>
              </div>
            </RadioGroup>
          </div>

          {trustType === "split" && (
            <div className="space-y-3 pt-2 border-t border-border">
              <div className="space-y-2">
                <Label htmlFor="revocable-amount">Revocable Amount</Label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">{currencySymbol(currency)}</span>
                  <Input
                    id="revocable-amount"
                    type="number"
                    className="pl-7"
                    value={revocableAmount || ""}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value) || 0;
                      setRevocableAmount(val);
                      setIrrevocableAmount(Math.max(0, extractedValue - val));
                    }}
                  />
                </div>
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="irrevocable-amount">Irrevocable Amount</Label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">{currencySymbol(currency)}</span>
                  <Input
                    id="irrevocable-amount"
                    type="number"
                    className="pl-7"
                    value={irrevocableAmount || ""}
                    onChange={(e) => {
                      const val = parseFloat(e.target.value) || 0;
                      setIrrevocableAmount(val);
                      setRevocableAmount(Math.max(0, extractedValue - val));
                    }}
                  />
                </div>
              </div>
              
              {revocableAmount + irrevocableAmount !== extractedValue && (
                <p className="text-sm text-destructive">
                  Amounts should total {formatCurrency(extractedValue, currency)}
                </p>
              )}
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleConfirm}>
            Confirm Allocation
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
