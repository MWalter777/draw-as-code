import type { Template } from './templates';

/**
 * Algorithms: flowcharts (start, decision, loop, process, end) and data-structure diagrams
 * (arrays, trees, graphs, hash maps). Each flow traces a real run on small input, and the step
 * notes show the data changing, so pressing Play explains the algorithm.
 */
export const ALGORITHM_TEMPLATES: Template[] = [
  {
    id: 'bubble-sort',
    name: 'Bubble sort',
    category: 'Algorithms',
    description: 'Compare neighbours and swap them until the largest values bubble to the end. Traced on [5, 1, 4, 2].',
    dsl: `title "Bubble sort"
direction TB

start begin "Start" comment="Input: an array, here [5, 1, 4, 2] (n = 4)"
variable init "i = 0" comment="i counts finished passes. After each pass the largest remaining value is in its final place"
loop outer "for i < n - 1" comment="One pass per value: n - 1 passes are always enough"
loop inner "for j < n - 1 - i" comment="Walks the neighbour pairs that are not sorted yet"
decision cmp "a[j] > a[j+1]?" comment="Are these two neighbours in the wrong order?"
process swap "swap a[j], a[j+1]" comment="Puts the smaller value first"
process nextj "j = j + 1" comment="Moves to the next pair"
process nexti "i = i + 1, j = 0" comment="The sorted part at the end grew by one"
end done "Sorted" comment="Output: [1, 2, 4, 5]. O(n^2) comparisons in the worst case, O(1) extra memory"

begin -> init
init -> outer
outer -> inner : yes
outer -> done : no
inner -> cmp : yes
inner -> nexti : no
cmp -> swap : yes
cmp -> nextj : no
swap -> nextj
nextj -> inner
nexti -> outer

flow "Sort [5, 1, 4, 2]" color=#ea580c {
  begin -> init "[5, 1, 4, 2]" note="Start with the unsorted array"
  init -> outer "i = 0" note="Pass 1 begins"
  outer -> inner "yes"
  inner -> cmp "5 vs 1" note="Compare the first pair"
  cmp -> swap "yes" note="5 > 1, so swap them: [1, 5, 4, 2]"
  swap -> nextj
  nextj -> inner "j = 1"
  inner -> cmp "5 vs 4"
  cmp -> swap "yes" note="5 > 4, swap: [1, 4, 5, 2]"
  swap -> nextj
  nextj -> inner "j = 2"
  inner -> cmp "5 vs 2"
  cmp -> swap "yes" note="5 > 2, swap: [1, 4, 2, 5]. The 5 has bubbled to the end"
  swap -> nextj
  nextj -> inner "j = 3"
  inner -> nexti "no" note="Pass 1 is done: the last place is final"
  nexti -> outer "i = 1" note="Pass 2 only needs to check the first three values"
  outer -> inner "yes"
  inner -> cmp "1 vs 4"
  cmp -> nextj "no" note="1 < 4: already in order, no swap"
  nextj -> inner "j = 1"
  inner -> cmp "4 vs 2"
  cmp -> swap "yes" note="4 > 2, swap: [1, 2, 4, 5]"
  swap -> nextj
  nextj -> inner "j = 2"
  inner -> nexti "no"
  nexti -> outer "i = 2" note="Pass 3 checks the first two values"
  outer -> inner "yes"
  inner -> cmp "1 vs 2"
  cmp -> nextj "no" note="In order. A pass with no swaps means the array is sorted"
  nextj -> inner "j = 1"
  inner -> nexti "no"
  nexti -> outer "i = 3"
  outer -> done "no" note="Done: [1, 2, 4, 5]"
}
`,
  },
  {
    id: 'insertion-sort',
    name: 'Insertion sort',
    category: 'Algorithms',
    description: 'Take the next value and slide it left into place, like sorting cards in your hand. Traced on [4, 3, 1].',
    dsl: `title "Insertion sort"
direction TB

start begin "Start" comment="Input: [4, 3, 1]. The part left of i is always sorted"
loop pick "for i = 1 .. n - 1" comment="Takes the next value that is not in the sorted part yet"
variable key "key=a[i], j=i-1" comment="Remembers the value to insert; j walks left through the sorted part"
decision cmp "a[j] > key?" comment="While j >= 0: is the value on the left bigger than the key?"
process shift "shift a[j] right" comment="a[j+1] = a[j], then j = j - 1. Moves the bigger value one place right to open a gap"
process place "a[j+1] = key" comment="Drops the key into the gap"
end done "Sorted" comment="Output: [1, 3, 4]. O(n) on nearly sorted data, O(n^2) in the worst case"

begin -> pick
pick -> key : yes
pick -> done : no
key -> cmp
cmp -> shift : yes
shift -> cmp
cmp -> place : no
place -> pick

flow "Sort [4, 3, 1]" color=#ea580c {
  begin -> pick "[4, 3, 1]" note="[4] on its own is already sorted"
  pick -> key "i = 1" note="key = 3"
  key -> cmp "4 > 3?"
  cmp -> shift "yes" note="4 moves right: [4, 4, 1]"
  shift -> cmp "j = -1"
  cmp -> place "no" note="Reached the start: 3 goes into the gap, [3, 4, 1]"
  place -> pick "i = 2"
  pick -> key "yes" note="key = 1"
  key -> cmp "4 > 1?"
  cmp -> shift "yes" note="[3, 4, 4]"
  shift -> cmp "3 > 1?"
  cmp -> shift "yes" note="[3, 3, 4]"
  shift -> cmp "j = -1"
  cmp -> place "no" note="1 goes to the front: [1, 3, 4]"
  place -> pick "i = 3"
  pick -> done "no" note="Every value is in place: [1, 3, 4]"
}
`,
  },
  {
    id: 'quicksort',
    name: 'Quicksort',
    category: 'Algorithms',
    description: 'Pick a pivot, put smaller values left and larger right, then sort each side the same way.',
    dsl: `title "Quicksort"
direction TB

array root "[7, 2, 9, 4, 3]" comment="quicksort(a) on the whole array"
process p1 "partition, pivot 3" comment="Pivot = last value. Smaller values move left of it, larger move right"
array l1 "[2]" comment="One value: already sorted (base case, the recursion stops)"
array r1 "[9, 4, 7]" comment="quicksort is called again on the right part"
process p2 "partition, pivot 7" comment="Same idea on the smaller part"
array l2 "[4]" comment="Base case"
array r2 "[9]" comment="Base case"
end result "[2, 3, 4, 7, 9]" comment="Sorted in place. Average O(n log n); O(n^2) if the pivots are always the smallest or largest"

root -> p1
p1 -> l1 : smaller
p1 -> r1 : larger
r1 -> p2
p2 -> l2 : smaller
p2 -> r2 : larger
l1 ~> result
l2 ~> result
r2 ~> result

flow "Sort [7, 2, 9, 4, 3]" color=#ea580c {
  root -> p1 "pivot = 3" note="Choose the last value, 3, as the pivot"
  p1 -> l1 "[2]" note="Only 2 is smaller: [2] | 3 | [9, 4, 7]. The 3 is now in its final place"
  & p1 -> r1 "[9, 4, 7]"
  l1 -> result "done" note="A single value is sorted: this branch stops"
  r1 -> p2 "pivot = 7" note="Recurse on [9, 4, 7] with pivot 7"
  p2 -> l2 "[4]" note="[4] | 7 | [9]"
  & p2 -> r2 "[9]"
  l2 -> result
  & r2 -> result note="All parts are sorted: [2, 3, 4, 7, 9]"
}
`,
  },
  {
    id: 'merge-sort',
    name: 'Merge sort',
    category: 'Algorithms',
    description: 'Split the array in halves until single values remain, then merge the sorted halves back together.',
    dsl: `title "Merge sort"
direction TB

array all "[8, 3, 5, 1]" comment="mergeSort(a): split in two halves"
array s1 "[8, 3]" comment="Left half, split again"
array s2 "[5, 1]" comment="Right half, split again"
array x8 "[8]" comment="A single value is sorted"
array x3 "[3]" comment="A single value is sorted"
array x5 "[5]" comment="A single value is sorted"
array x1 "[1]" comment="A single value is sorted"
process m1 "merge: [3, 8]" comment="Repeatedly take the smaller front value of the two lists"
process m2 "merge: [1, 5]" comment="Same merge on the right side"
end m3 "[1, 3, 5, 8]" comment="Final merge of [3, 8] and [1, 5]. Always O(n log n), needs O(n) extra memory"

all -> s1 : split
all -> s2 : split
s1 -> x8
s1 -> x3
s2 -> x5
s2 -> x1
x8 -> m1
x3 -> m1
x5 -> m2
x1 -> m2
m1 -> m3
m2 -> m3

flow "Sort [8, 3, 5, 1]" color=#ea580c {
  all -> s1, s2 "split" note="Split [8, 3, 5, 1] into [8, 3] and [5, 1]"
  s1 -> x8, x3 "split" note="Keep splitting until every part has one value"
  & s2 -> x5, x1 "split"
  x8 -> m1 note="Merge [8] and [3]: 3 is smaller, then 8, giving [3, 8]"
  & x3 -> m1
  x5 -> m2 note="Merge [5] and [1]: [1, 5]"
  & x1 -> m2
  m1 -> m3 "[3, 8]" note="Compare fronts: 1 < 3 takes 1, 3 < 5 takes 3, 5 < 8 takes 5, then 8"
  & m2 -> m3 "[1, 5]"
}
`,
  },
  {
    id: 'binary-search',
    name: 'Binary search',
    category: 'Algorithms',
    description: 'Find a value in a sorted array by halving the search range each step. One search that finds it, one that does not.',
    dsl: `title "Binary search"
direction TB

start begin "Start" comment="Sorted array [1, 3, 5, 7, 9, 11] and a target value"
variable init "lo = 0, hi = n - 1" comment="The target, if present, is somewhere between lo and hi"
loop check "while lo <= hi" comment="Stops when the range is empty"
process mid "mid = (lo+hi) / 2" comment="Look at the middle of the remaining range"
decision eq "a[mid] == target?" comment="Did we hit it?"
decision lt "a[mid] < target?" comment="Which half can still contain the target?"
process right "lo = mid + 1" comment="The target is bigger: drop the left half"
process left "hi = mid - 1" comment="The target is smaller: drop the right half"
end found "return mid" comment="O(log n): about 20 steps for a million values"
end missing "return -1" comment="The range became empty"

begin -> init
init -> check
check -> mid : yes
check -> missing : no
mid -> eq
eq -> found : yes
eq -> lt : no
lt -> right : yes
lt -> left : no
right -> check
left -> check

flow "Find 9" color=#ea580c {
  begin -> init "target 9"
  init -> check "lo 0, hi 5"
  check -> mid "yes"
  mid -> eq "a[2] = 5" note="The middle value is 5"
  eq -> lt "no"
  lt -> right "5 < 9" note="9 is bigger than 5, so it can only be in the right half"
  right -> check "lo 3, hi 5"
  check -> mid "yes"
  mid -> eq "a[4] = 9" note="The middle of [7, 9, 11] is 9"
  eq -> found "yes" note="Found at index 4 after 2 looks instead of 5"
}

flow "Find 4 (missing)" color=#64748b {
  begin -> init "target 4"
  init -> check "lo 0, hi 5"
  check -> mid "yes"
  mid -> eq "a[2] = 5"
  eq -> lt "no"
  lt -> left "5 > 4" note="4 is smaller: keep only the left half"
  left -> check "lo 0, hi 1"
  check -> mid "yes"
  mid -> eq "a[0] = 1"
  eq -> lt "no"
  lt -> right "1 < 4"
  right -> check "lo 1, hi 1"
  check -> mid "yes"
  mid -> eq "a[1] = 3"
  eq -> lt "no"
  lt -> right "3 < 4"
  right -> check "lo 2, hi 1"
  check -> missing "no" note="lo passed hi: 4 is not in the array"
}
`,
  },
  {
    id: 'binary-search-tree',
    name: 'Binary search tree',
    category: 'Algorithms',
    description: 'Smaller values go left, larger go right: search, insert and find the minimum by walking down one path.',
    dsl: `title "Binary search tree"
direction TB

treenode n8 "8" comment="The root. Everything in the left subtree is smaller, everything on the right is larger"
treenode n3 "3" comment="Left child of 8"
treenode n10 "10" comment="Right child of 8"
treenode n1 "1" comment="A leaf: no children. It is the minimum (leftmost node)"
treenode n6 "6" comment="Between 3 and 8, so it sits right of 3"
treenode n14 "14" comment="Right child of 10"
treenode n4 "4" comment="Left child of 6"
treenode n7 "7" comment="Right child of 6"
treenode n13 "13" comment="Added by the Insert flow: bigger than 10, smaller than 14"

n8 -> n3 : left
n8 -> n10 : right
n3 -> n1 : left
n3 -> n6 : right
n6 -> n4 : left
n6 -> n7 : right
n10 -> n14 : right
n14 -> n13 : left

flow "Search 7" color=#ea580c {
  n8 -> n3 "7 < 8" note="Start at the root: 7 is smaller than 8, go left"
  n3 -> n6 "7 > 3" note="7 is bigger than 3, go right"
  n6 -> n7 "7 > 6" note="Found 7 after 3 comparisons. Cost = height of the tree, O(log n) when balanced"
}

flow "Insert 13" color=#22c55e {
  n8 -> n10 "13 > 8" note="Walk down exactly like a search"
  n10 -> n14 "13 > 10"
  n14 -> n13 "13 < 14" note="The left spot under 14 is empty, so 13 goes there"
}

flow "Search 4" color=#0ea5e9 {
  n8 -> n3 "4 < 8"
  n3 -> n6 "4 > 3"
  n6 -> n4 "4 < 6" note="Found 4"
}

flow "Find the minimum" color=#8b5cf6 {
  n8 -> n3 "go left"
  n3 -> n1 "go left" note="Keep going left until there is no left child: the minimum is 1"
}
`,
  },
  {
    id: 'tree-traversal',
    name: 'Tree traversals (pre, in, post-order)',
    category: 'Algorithms',
    description: 'The three depth-first ways to visit every node of a binary tree, and what each one is used for.',
    dsl: `title "Tree traversals"
direction TB

treenode a "A" comment="Root"
treenode b "B" comment="Left subtree root"
treenode c "C" comment="Right subtree root"
treenode d "D" comment="Leaf"
treenode e "E" comment="Leaf"
treenode f "F" comment="Leaf (right child of C)"

a -> b : left
a -> c : right
b -> d : left
b -> e : right
c -> f : right

flow "Pre-order: node, left, right" color=#ea580c {
  a -> b "visit B" note="Visit a node before its children. Output: A, B"
  b -> d "visit D" note="A, B, D"
  b <- d "back"
  b -> e "visit E" note="A, B, D, E"
  b <- e "back"
  a <- b "back"
  a -> c "visit C" note="A, B, D, E, C"
  c -> f "visit F" note="A, B, D, E, C, F. Used to copy or serialize a tree"
}

flow "In-order: left, node, right" color=#22c55e {
  a -> b "go left"
  b -> d "go left" note="D has no left child, so visit it first. Output: D"
  b <- d "visit B" note="D, B"
  b -> e "visit E" note="D, B, E"
  b <- e "back"
  a <- b "visit A" note="D, B, E, A"
  a -> c "visit C" note="C has no left child: D, B, E, A, C"
  c -> f "visit F" note="D, B, E, A, C, F. On a binary search tree this is sorted order"
}

flow "Post-order: left, right, node" color=#8b5cf6 {
  a -> b "go left"
  b -> d "visit D" note="Children first. Output: D"
  b <- d "back"
  b -> e "visit E" note="D, E"
  b <- e "visit B" note="Both children done: D, E, B"
  a <- b "back"
  a -> c "go right"
  c -> f "visit F" note="D, E, B, F"
  c <- f "visit C" note="D, E, B, F, C"
  a <- c "visit A" note="D, E, B, F, C, A. Used to delete a tree or evaluate an expression"
}
`,
  },
  {
    id: 'bfs',
    name: 'Breadth-first search (BFS)',
    category: 'Algorithms',
    description: 'Explore a graph level by level with a queue; it finds the path with the fewest edges.',
    dsl: `title "Breadth-first search"
direction LR

vertex a "A" comment="Start vertex. Queue: [A]"
vertex b "B" comment="1 edge from A"
vertex c "C" comment="1 edge from A"
vertex d "D" comment="2 edges from A"
vertex e "E" comment="2 edges from A"
vertex f "F" comment="3 edges from A"

a -> b
a -> c
b -> d
c -> d
c -> e
d -> f
e -> f

flow "Explore from A" color=#ea580c {
  a -> b, c "enqueue" note="Take A from the queue and add its neighbours. Queue: [B, C]"
  b -> d "enqueue D" note="Take B: D is new. Queue: [C, D]"
  c -> d "seen" note="Take C: D was already discovered, skip it"
  c -> e "enqueue E" note="E is new. Queue: [D, E]"
  d -> f "enqueue F" note="Take D: F is new. Queue: [E, F]"
  e -> f "seen" note="Take E: F already seen. Then F. Every vertex is visited once: O(V + E)"
}

flow "Shortest path A to F" color=#0ea5e9 {
  a -> b "1"
  b -> d "2"
  d -> f "3" note="BFS reaches F first through A, B, D, F: 3 edges, the fewest possible in an unweighted graph"
}
`,
  },
  {
    id: 'dfs',
    name: 'Depth-first search (DFS)',
    category: 'Algorithms',
    description: 'Go as deep as possible, then backtrack, using a stack (or recursion). Finds a way out of a maze.',
    dsl: `title "Depth-first search"
direction LR

vertex s "Start" comment="Push Start on the stack"
vertex a "A" comment="Room A"
vertex b "B" comment="Room B"
vertex c "C" comment="Dead end"
vertex d "D" comment="Room D"
vertex g "Goal" comment="The exit we are looking for"

s -> a
s -> b
a -> c
a -> d
b -> d
d -> g

flow "Find the goal" color=#ea580c {
  s -> a "push A" note="Go deep first: Start, A. Stack: [B, A]"
  a -> c "push C" note="Keep going: C"
  a <- c "backtrack" note="C is a dead end: pop it and return to A"
  a -> d "push D" note="Try A's next neighbour"
  d -> g "found" note="Reached the goal. Path: Start, A, D, Goal (not necessarily the shortest)"
}

flow "Visit everything" color=#8b5cf6 {
  s -> a "A"
  a -> c "C"
  a <- c "back"
  a -> d "D"
  d -> g "Goal"
  d <- g "back"
  a <- d "back"
  s <- a "back" note="A is finished. Back at Start, try its other neighbour"
  s -> b "B"
  b -> d "seen" note="D was already visited: skip it. Every vertex visited once: O(V + E)"
}
`,
  },
  {
    id: 'dijkstra',
    name: "Dijkstra's shortest path",
    category: 'Algorithms',
    description: 'Shortest distances in a weighted graph: always settle the closest unvisited vertex and relax its edges.',
    dsl: `title "Dijkstra's shortest path"
direction LR

vertex a "A (0)" comment="Source. Distance 0; every other distance starts at infinity"
vertex b "B (3)" comment="Final distance 3, through C"
vertex c "C (1)" comment="Final distance 1"
vertex d "D (4)" comment="Final distance 4, through C and B"
vertex e "E (7)" comment="Final distance 7"

a -> b : 4
a -> c : 1
c -> b : 2
c -> d : 5
b -> d : 1
d -> e : 3

flow "Distances from A" color=#ea580c {
  a -> b "4" note="Settle A (0). Relax its edges: B = 4, C = 1"
  & a -> c "1"
  c -> b "1 + 2 = 3" note="Settle C, the closest (1). B improves: 3 < 4"
  & c -> d "1 + 5 = 6" note="D = 6 for now"
  b -> d "3 + 1 = 4" note="Settle B (3). D improves: 4 < 6"
  d -> e "4 + 3 = 7" note="Settle D (4), then E = 7. With a heap: O((V + E) log V)"
}

flow "Route A to E" color=#0ea5e9 {
  a -> c "1"
  c -> b "3"
  b -> d "4"
  d -> e "7" note="Follow the best predecessors: A, C, B, D, E costs 7"
}
`,
  },
  {
    id: 'fibonacci-memo',
    name: 'Recursion with memoization (Fibonacci)',
    category: 'Algorithms',
    description: 'fib(n) calls itself twice; a memo table remembers answers so the same call is never computed twice.',
    dsl: `title "Fibonacci with memoization"
direction TB

call f5 "fib(5)" comment="fib(n) = fib(n - 1) + fib(n - 2)"
call f4 "fib(4)" comment="Left recursive call"
call f3b "fib(3) again" comment="Without the memo this would recompute a whole subtree"
call f3 "fib(3)" comment="Computed once, then saved"
call f2b "fib(2) = 1" comment="Base case"
call f2 "fib(2) = 1" comment="Base case: fib(1) = fib(2) = 1"
call f1 "fib(1) = 1" comment="Base case"
hashmap memo "memo" comment="n to fib(n). Turns O(2^n) calls into O(n)"

f5 -> f4
f5 -> f3b
f4 -> f3
f4 -> f2b
f3 -> f2
f3 -> f1
f3 -> memo : put
f3b -> memo : get

flow "fib(5)" color=#ea580c {
  f5 -> f4 "call" note="fib(5) first needs fib(4)"
  f4 -> f3 "call"
  f3 -> f2 "call"
  f3 <- f2 "1" note="Base case returns 1"
  f3 -> f1 "call"
  f3 <- f1 "1" note="fib(3) = 1 + 1 = 2"
  f3 -> memo "memo[3] = 2" note="Save the answer"
  f4 <- f3 "2"
  f4 -> f2b "call"
  f4 <- f2b "1" note="fib(4) = 2 + 1 = 3"
  f5 <- f4 "3"
  f5 -> f3b "call" note="Now fib(5) needs fib(3) again"
  f3b -> memo "memo[3]?"
  f3b <- memo "2" note="Cache hit: answered instantly, no recursion"
  f5 <- f3b "2" note="fib(5) = 3 + 2 = 5"
}
`,
  },
  {
    id: 'two-sum',
    name: 'Two Sum with a hash map',
    category: 'Algorithms',
    description: 'Find two numbers that add up to a target in one pass by remembering what you have already seen.',
    dsl: `title "Two Sum with a hash map"
direction TB

array nums "[2, 7, 11, 15]" comment="Input array; target = 9"
loop each "for i, x in nums" comment="One pass over the array"
process need "need = target - x" comment="The partner value that would complete the sum"
decision check "need in seen?" comment="Have we already met the partner?"
hashmap seen "seen {x: i}" comment="Every value visited so far, mapped to its index"
process store "seen[x] = i" comment="Remember x for later values"
end found "[seen[need], i]" comment="O(n) time instead of O(n^2) for checking every pair"

nums -> each
each -> need
need -> check
check -> seen : get
check -> found : yes
check -> store : no
store -> seen : put
store -> each : next

flow "target = 9" color=#ea580c {
  nums -> each "x = 2, i = 0"
  each -> need "9 - 2 = 7"
  need -> check "7"
  check -> seen "7?"
  check <- seen "no" note="Nothing seen yet"
  check -> store "no"
  store -> seen "2 at 0" note="seen = {2: 0}"
  store -> each "next"
  each -> need "x = 7, i = 1"
  need -> check "9 - 7 = 2"
  check -> seen "2?"
  check <- seen "index 0" note="2 was seen at index 0"
  check -> found "yes" note="Answer: [0, 1], because 2 + 7 = 9"
}
`,
  },
];
