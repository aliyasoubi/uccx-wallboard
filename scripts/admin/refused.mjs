/** Something that can't be done, with the reason for whoever asked. */
export class Refused extends Error {
  constructor(status, reason) {
    super(reason);
    this.status = status;
  }
}
