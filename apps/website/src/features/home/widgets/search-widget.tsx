import { useNavigate } from "@tanstack/react-router";
import { ArrowRightIcon } from "lucide-react";
import { useState } from "react";
import { Button } from "@/ui/components/button";
import { SearchInput } from "@/ui/components/search-input";
import { catalogItem } from "../../layout/navigation";
import { createHomeSearch } from "../search";

export function SearchWidget() {
  const [keyword, setKeyword] = useState("");
  const navigate = useNavigate();
  return (
    <form
      role="search"
      aria-label="图鉴搜索"
      className="@container/search flex h-full items-center gap-2 rounded-2xl border bg-card px-3"
      onKeyDown={(event) => {
        if (event.key === "Enter" && (event.nativeEvent.isComposing || event.keyCode === 229)) {
          event.preventDefault();
        }
      }}
      onSubmit={(event) => {
        event.preventDefault();
        const search = createHomeSearch(keyword);
        if (search) void navigate({ to: catalogItem.to, search });
      }}
    >
      <SearchInput
        className="min-w-0 flex-1"
        ariaLabel="搜索图鉴物品名称"
        placeholder="搜索物品名称或拼音…"
        value={keyword}
        onValueChange={setKeyword}
      />
      <Button type="submit" aria-label="搜索">
        <span className="hidden @min-[17rem]/search:inline">搜索</span>
        <ArrowRightIcon aria-hidden="true" />
      </Button>
    </form>
  );
}
