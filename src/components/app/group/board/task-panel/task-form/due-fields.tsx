/**
 * When a task is next due: a day, and a time only if it matters.
 *
 * Two fields, and that is what the endpoint stores. No time means the task is
 * due sometime that day, so nobody has to type 23:59 to say so, and the time
 * is picked on the half hour rather than typed: the sweep runs every 30
 * minutes, so an off-grid time works and sits oddly between runs.
 */

import { FIELD_INFO } from "@/components/app/group/board/task-panel/task-form/task-form.labels";
import { HALVES } from "@/components/app/group/board/task-panel/task-form/task-form.styles";
import { InfoTip } from "@/components/common/info-tip/info-tip";
import { TextField } from "@/components/common/text-field/text-field";
import { TimeSelect } from "@/components/common/time-select/time-select";

type DueFieldsProps = {
  date: string;
  time: string;
  // Today where the reader is, which the picker will not go back past: the
  // endpoint refuses a new due date that has gone by. A stored past date still
  // shows and still posts, the form running its own validation.
  min: string;
  // Carries the repeating-task refusal as well as a malformed date.
  error?: string;
  onDate: (value: string) => void;
  onTime: (value: string) => void;
};

const TIME_LABEL = "Due time";

const TIME_ID = "task-due-time";

/** Renders the due day and its optional time, half a row each. */
export function DueFields({ date, time, min, error, onDate, onTime }: Readonly<DueFieldsProps>) {
  return (
    <div className={HALVES}>
      <TextField
        label="Due date"
        name="dueDate"
        info={FIELD_INFO.dueDate}
        type="date"
        min={min}
        value={date}
        onChange={(event) => onDate(event.target.value)}
        error={error}
      />

      {/* The picker draws no label of its own, so this mirrors `TextField`'s
          own row, whose `relative` is what the bubble hangs from. */}
      <div className="relative flex flex-col gap-1.5">
        <div className="relative flex items-center gap-1">
          <label htmlFor={TIME_ID} className="text-label-md text-foreground">
            {TIME_LABEL}
          </label>

          <InfoTip label={TIME_LABEL} text={FIELD_INFO.dueTime} place="above-end" />
        </div>

        <TimeSelect
          id={TIME_ID}
          name="dueTime"
          label={TIME_LABEL}
          value={time}
          onChange={onTime}
          clearable
        />
      </div>
    </div>
  );
}
