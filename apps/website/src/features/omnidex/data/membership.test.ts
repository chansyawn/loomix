import { expect, test } from "vite-plus/test";
import { indexCollectionMembers } from "./membership";

test("集合成员按原顺序展示，未收录的成员保留位置，区分未知和空集合", () => {
  const apple = { id: 1, name: "苹果", image: null, rarity: null };
  const pear = { id: 2, name: "梨", image: null, rarity: null };
  const groups = [
    { id: 11, members: [2, 3, 1] },
    { id: 12, members: null },
    { id: 13, members: [] },
  ];
  const members = indexCollectionMembers(groups, (group) => group.members, [apple, pear]);
  expect(members.get(11)).toEqual([pear, { id: 3 }, apple]);
  expect(members.get(12)).toBeNull();
  expect(members.get(13)).toEqual([]);
});
