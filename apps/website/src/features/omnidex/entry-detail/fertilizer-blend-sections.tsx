import { Link } from "@tanstack/react-router";
import { ArrowUpRightIcon } from "lucide-react";
import { fertilizerEffects } from "@loomix/schema/fertilizer-blend";
import { useState } from "react";
import type { DetailSection } from "@/features/wiki-pages/detail-page/detail-page";
import type { ResourceState } from "@/features/resources/use-resource";
import type { readFertilizerItem } from "@/features/topics/fertilizer-blend/data";
import { fertilizerEffectLabels, type Ingredient } from "@/features/topics/fertilizer-blend/model";
import { Button } from "@/ui/components/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/ui/components/table";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/ui/components/select";
import { QualityBadge, qualityNames } from "../quality";
import { RelationLoadError } from "./item-relation-presentation";

export function fertilizerBlendSections(
  state?: ResourceState<Awaited<ReturnType<typeof readFertilizerItem>>>,
): DetailSection[] {
  if (state?.status === "error")
    return [
      {
        id: "fertilizer-blend",
        title: "配肥",
        content: <RelationLoadError label="配肥资料" retry={state.retry} />,
      },
    ];
  if (state?.status !== "ready") return [];
  const { ingredient, product } = state.value;
  const sections: DetailSection[] = [];
  if (ingredient)
    sections.push({
      id: "fertilizer-blend",
      title: "配肥用途",
      content: <IngredientUses ingredient={ingredient} />,
    });
  if (product)
    sections.push({
      id: "fertilizer-effect",
      title: "施肥效果",
      content: <p className="text-sm">{product.description}</p>,
    });
  return sections;
}

function IngredientUses({ ingredient }: { ingredient: Ingredient }) {
  const [rank, setRank] = useState(ingredient.variants[0]!.rank);
  return (
    <>
      <Table className="max-w-md">
        <TableHeader>
          <TableRow>
            <TableHead>每份原料</TableHead>
            {fertilizerEffects.map((effect) => (
              <TableHead key={effect} className="text-right">
                {fertilizerEffectLabels[effect]}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {ingredient.variants.map((variant) => (
            <TableRow key={variant.rank}>
              <TableCell>
                <QualityBadge quality={variant.rank} />
              </TableCell>
              {fertilizerEffects.map((effect) => (
                <TableCell key={effect} className="text-right">
                  {variant.effects[effect] ? `+${variant.effects[effect]}` : "0"}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {ingredient.variants.length > 1 && (
          <Select
            value={rank}
            onValueChange={(next) => {
              if (next !== null) setRank(next);
            }}
          >
            <SelectTrigger aria-label="带入计算器的品质">
              <SelectValue>{qualityNames[rank]}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {ingredient.variants.map((variant) => (
                <SelectItem key={variant.rank} value={variant.rank}>
                  {qualityNames[variant.rank]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        <Button
          variant="outline"
          nativeButton={false}
          render={<Link to="/fertilizer-blend" search={{ itemId: ingredient.itemId, rank }} />}
        >
          用此物品配肥 <ArrowUpRightIcon />
        </Button>
      </div>
    </>
  );
}
