import { CliPlayGround, ReactPlayGround, VuePlayGround } from "../../components/PlayGround";

export const EditableExample = ({ runtime }: { runtime: "react" | "vue" | "ink" }) => {
  if (runtime === "react") return <ReactPlayGround />;
  if (runtime === "vue") return <VuePlayGround />;
  return __MY_REACT__ ? <CliPlayGround /> : null;
};
