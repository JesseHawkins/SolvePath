/** "Practice this on my cube": makes a fresh cube for a drill or a case, and opens it on Solve. */
import { drillById } from "@solvepath/learning";
import { useState } from "react";
import { useNavigate } from "react-router";
import { tellIfFails } from "../components/notice";
import { askSolver } from "../solver/client";

export function usePractice() {
  const navigate = useNavigate();
  /** The drill or case whose cube is being made right now. */
  const [making, setMaking] = useState<string | null>(null);
  const practice = (id: string) => {
    setMaking(id);
    tellIfFails(
      askSolver<{ setup: string } | null>((s) => (drillById(id) ? s.drill(id) : s.caseCube(id)))
        .then((made) => {
          if (!made) return;
          void navigate(
            `/solve?practice=${encodeURIComponent(id)}&setup=${encodeURIComponent(made.setup)}`,
          );
        })
        .finally(() => setMaking(null)),
    );
  };
  return { making, practice };
}
