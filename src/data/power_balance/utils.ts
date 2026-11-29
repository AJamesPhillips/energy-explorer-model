
export function safe_index__number(array: number[], index: number): number
{
    return safe_index(array, index, () => 0)
}

export function safe_index__array<A>(array: Array<A>[], index: number): Array<A>
{
    return safe_index(array, index, () => [])
}

export function safe_index<V>(array: V[], index: number, defalt?: () => V): V
{
    let value = array[index]
    if (value === undefined)
    {
        const error_message = `Index ${index} out of bounds for array of length ${array.length}.`
        if (!defalt) throw new Error(error_message)

        console.error(error_message)
        value = defalt()
    }
    return value
}
