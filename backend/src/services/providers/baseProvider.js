class BaseProvider {
    constructor(name, channel) {
        this.name = name;
        this.channel = channel;
    }

    async send(params) {
        throw new Error(`send() not implemented in ${this.constructor.name}`);
    }
}

module.exports = BaseProvider;